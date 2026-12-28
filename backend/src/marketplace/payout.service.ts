import { PrismaService } from "@/common/services/prisma.service";
import { Prisma } from "@/generated/prisma/client";
import { StripeService } from "@/stripe/stripe.service";
import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";

@Injectable()
export class PayoutService {
    private readonly logger = new Logger(PayoutService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly stripe: StripeService,
    ) {}

    async listPayouts() {
        const items = await this.prisma.order.findMany({
            where: { sellerId: { not: null } },
            select: {
                id: true,
                orderNumber: true,
                status: true,
                paymentStatus: true,
                rentalFee: true,
                extendedFee: true,
                shippingFee: true,
                platformCommission: true,
                depositForfeited: true,
                sellerPayout: true,
                payoutStatus: true,
                payoutReleaseAt: true,
                stripeTransferId: true,
                deliveredAt: true,
                completedAt: true,
                createdAt: true,
                seller: {
                    select: {
                        id: true,
                        displayName: true,
                        slug: true,
                        stripeAccountId: true,
                        payoutsEnabled: true,
                        completedOrders: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });
        return { items };
    }

    @Cron(CronExpression.EVERY_HOUR)
    async handleScheduledPayouts() {
        const now = new Date();
        const dueOrders = await this.prisma.order.findMany({
            where: {
                sellerId: { not: null },
                paymentStatus: "PAID",
                payoutStatus: "SCHEDULED",
                payoutReleaseAt: { lte: now },
            },
            select: { id: true, orderNumber: true },
        });

        if (!dueOrders.length) return;
        this.logger.log(`Processing ${dueOrders.length} due marketplace payout(s)...`);

        for (const order of dueOrders) {
            try {
                await this.releaseOrderPayout(order.id);
            } catch (error) {
                this.logger.error(`Failed scheduled payout for ${order.orderNumber}: ${(error as Error).message}`);
            }
        }
    }

    async releaseOrderPayout(orderId: string) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: {
                seller: {
                    select: {
                        id: true,
                        displayName: true,
                        stripeAccountId: true,
                        payoutsEnabled: true,
                    },
                },
            },
        });
        if (!order || !order.sellerId || !order.seller) {
            throw new NotFoundException("Marketplace order not found");
        }
        if (order.paymentStatus !== "PAID") {
            throw new BadRequestException("Order payment has not been confirmed");
        }
        if (order.payoutStatus === "RELEASED") {
            throw new BadRequestException("Payout has already been released");
        }

        const amountCents = new Prisma.Decimal(order.sellerPayout).times(100).round().toNumber();
        if (amountCents <= 0) {
            throw new BadRequestException("Seller payout amount must be positive");
        }

        if (!this.stripe.isConfigured) {
            this.logger.warn(`Skipping Stripe transfer for order ${order.orderNumber}: Stripe is not configured.`);
            return { skipped: true, reason: "Stripe not configured", orderId: order.id };
        }

        if (!order.seller.stripeAccountId) {
            await this.prisma.order.update({
                where: { id: orderId },
                data: { payoutStatus: "FAILED" },
            });
            throw new BadRequestException("Seller has not connected a Stripe Express account");
        }

        try {
            const transfer = await this.stripe.createTransfer({
                amountCents,
                destinationAccountId: order.seller.stripeAccountId,
                orderId: order.id,
                orderNumber: order.orderNumber,
            });

            const updated = await this.prisma.order.update({
                where: { id: orderId },
                data: {
                    payoutStatus: "RELEASED",
                    stripeTransferId: transfer.id,
                    payoutReleaseAt: order.payoutReleaseAt ?? new Date(),
                },
            });

            this.logger.log(`Released $${order.sellerPayout.toString()} to seller ${order.seller.displayName} (${transfer.id})`);
            return updated;
        } catch (error) {
            await this.prisma.order.update({
                where: { id: orderId },
                data: { payoutStatus: "FAILED" },
            });
            throw new BadRequestException(`Stripe transfer failed: ${(error as Error).message}`);
        }
    }
}
