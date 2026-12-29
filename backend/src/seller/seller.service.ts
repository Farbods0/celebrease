import { EmailService } from "@/common/services/email.service";
import { PrismaService } from "@/common/services/prisma.service";
import { MarketplaceService } from "@/marketplace/marketplace.service";
import { Prisma } from "@/generated/prisma/client";
import { KitTier, OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { ApplySellerDto } from "@/seller/dto/apply-seller.dto";
import { CreateSellerKitDto, UpdateSellerKitDto } from "@/seller/dto/seller-kit.dto";
import { InspectSellerOrderDto, ShipSellerOrderDto } from "@/seller/dto/seller-order.dto";
import { UpdateSellerDto } from "@/seller/dto/update-seller.dto";
import { StripeService } from "@/stripe/stripe.service";
import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";

function slugify(input: string): string {
    return (
        input
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "seller"
    );
}

function decimalToCents(value: Prisma.Decimal | string | number): number {
    return new Prisma.Decimal(value).times(100).round().toNumber();
}

@Injectable()
export class SellerService {
    private readonly logger = new Logger(SellerService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly stripe: StripeService,
        private readonly config: ConfigService,
        private readonly email: EmailService,
        private readonly marketplace: MarketplaceService,
    ) {}

    private async getSettings() {
        return this.prisma.siteSettings.upsert({
            where: { id: "singleton" },
            create: { id: "singleton" },
            update: {},
        });
    }

    private async requireSeller(userId: string) {
        const seller = await this.prisma.seller.findUnique({ where: { userId } });
        if (!seller) throw new NotFoundException("Seller profile not found");
        return seller;
    }

    private async requireApprovedSeller(userId: string) {
        const seller = await this.requireSeller(userId);
        if (seller.status !== "APPROVED") {
            throw new ForbiddenException(`Seller account is ${seller.status.toLowerCase()} and not approved for this action`);
        }
        return seller;
    }

    private async validateKitPricingAndFulfillment(input: {
        tier: KitTier;
        price30Day: number;
        price60Day: number;
        deposit: number;
        offersShipping: boolean;
        offersPickup: boolean;
        offersLocalDelivery: boolean;
        shippingFee: number | null;
        localDeliveryFee: number | null;
    }) {
        const [band, settings] = await Promise.all([
            this.prisma.pricingBand.findUnique({ where: { tier: input.tier } }),
            this.getSettings(),
        ]);
        if (!band) {
            throw new BadRequestException(`Pricing band not configured for tier ${input.tier}`);
        }

        const min30 = Number(band.min30);
        const max30 = Number(band.max30);
        const min60 = Number(band.min60);
        const max60 = Number(band.max60);
        const minDeposit = Number(band.minDeposit);
        const maxDeposit = Number(band.maxDeposit);
        const maxLocalDeliveryFee = Number(band.maxLocalDeliveryFee);

        if (input.price30Day < min30 || input.price30Day > max30) {
            throw new BadRequestException(`30-day price for ${input.tier} must be between $${min30} and $${max30}`);
        }
        if (input.price60Day < min60 || input.price60Day > max60) {
            throw new BadRequestException(`60-day price for ${input.tier} must be between $${min60} and $${max60}`);
        }
        if (input.price60Day < input.price30Day) {
            throw new BadRequestException("60-day price must be greater than or equal to 30-day price");
        }
        if (input.deposit < minDeposit || input.deposit > maxDeposit) {
            throw new BadRequestException(`Deposit for ${input.tier} must be between $${minDeposit} and $${maxDeposit}`);
        }

        if (!input.offersShipping && !input.offersPickup && !input.offersLocalDelivery) {
            throw new BadRequestException("At least one fulfillment method (shipping, pickup, or local delivery) must be enabled");
        }

        if (input.offersShipping && input.shippingFee != null) {
            if (input.shippingFee < 0 || input.shippingFee > settings.maxShippingFee) {
                throw new BadRequestException(`Shipping fee must be between $0 and $${settings.maxShippingFee}`);
            }
        }

        if (input.offersLocalDelivery && input.localDeliveryFee != null) {
            if (input.localDeliveryFee < 0 || input.localDeliveryFee > maxLocalDeliveryFee) {
                throw new BadRequestException(`Local delivery fee for ${input.tier} must be between $0 and $${maxLocalDeliveryFee}`);
            }
        }
    }

    // ─── Seller Profile & Onboarding ────────────────────────────────────

    async apply(userId: string, dto: ApplySellerDto) {
        const settings = await this.getSettings();
        if (!settings.sellerApplicationsOpen) {
            throw new BadRequestException("Seller applications are currently closed");
        }

        const existing = await this.prisma.seller.findUnique({ where: { userId } });
        if (existing) {
            throw new ConflictException("You already have a seller application");
        }

        const baseSlug = slugify(dto.displayName);
        let slug = baseSlug;
        const slugTaken = await this.prisma.seller.findUnique({ where: { slug }, select: { id: true } });
        if (slugTaken) {
            slug = `${baseSlug}-${randomBytes(2).toString("hex")}`;
        }

        const seller = await this.prisma.seller.create({
            data: {
                userId,
                type: dto.type,
                displayName: dto.displayName,
                slug,
                businessName: dto.businessName ?? null,
                bio: dto.bio ?? null,
                phone: dto.phone,
                postalCode: dto.postalCode.trim(),
                city: dto.city.trim(),
                state: dto.state.trim(),
                status: "PENDING",
            },
        });

        void this.notifyNewSellerApplication(seller, settings).catch((err) => {
            this.logger.warn(`Failed to send seller application notification: ${err instanceof Error ? err.message : String(err)}`);
        });

        return seller;
    }

    private async notifyNewSellerApplication(
        seller: {
            userId: string;
            displayName: string;
            type: string;
            city: string;
            state: string;
            postalCode: string;
            phone: string;
        },
        settings: { sellerApplicationNotifyEmail: string; supportEmail: string },
    ) {
        const applicant = await this.prisma.user.findUnique({
            where: { id: seller.userId },
            select: { email: true },
        });

        let recipients = settings.sellerApplicationNotifyEmail
            .split(",")
            .map((e) => e.trim())
            .filter(Boolean);

        if (recipients.length === 0 && settings.supportEmail?.trim()) {
            recipients = [settings.supportEmail.trim()];
        }
        if (recipients.length === 0) {
            const admins = await this.prisma.user.findMany({
                where: { role: "superadmin" },
                select: { email: true },
            });
            recipients = admins.map((a) => a.email).filter(Boolean);
        }

        if (recipients.length === 0) return;

        const clientOrigins = (this.config.get<string>("client") || "").split(",").map((s) => s.trim());
        const adminUrl = clientOrigins.find((u) => u.includes("admin")) || "https://admin.celebrease.com";

        this.logger.log(
            `[MARKETPLACE] New seller application "${seller.displayName}" (${seller.city}, ${seller.state}) -> notifying ${recipients.join(", ")}`,
        );

        await this.email.sendSellerApplicationNotification({
            to: recipients,
            seller: {
                displayName: seller.displayName,
                type: seller.type,
                city: seller.city,
                state: seller.state,
                postalCode: seller.postalCode,
                phone: seller.phone,
                applicantEmail: applicant?.email ?? "unknown",
            },
            adminUrl,
        });
    }

    async getMe(userId: string) {
        const seller = await this.requireSeller(userId);
        const [listingsCount, approvedListingsCount, ordersCount, releasedAgg, pendingAgg] = await Promise.all([
            this.prisma.kit.count({ where: { sellerId: seller.id } }),
            this.prisma.kit.count({ where: { sellerId: seller.id, moderationStatus: "APPROVED" } }),
            this.prisma.order.count({ where: { sellerId: seller.id, paymentStatus: "PAID" } }),
            this.prisma.order.aggregate({
                where: { sellerId: seller.id, payoutStatus: "RELEASED" },
                _sum: { sellerPayout: true },
            }),
            this.prisma.order.aggregate({
                where: { sellerId: seller.id, payoutStatus: { in: ["HELD", "SCHEDULED"] } },
                _sum: { sellerPayout: true },
            }),
        ]);

        return {
            ...seller,
            stats: {
                listingsCount,
                approvedListingsCount,
                ordersCount,
                totalEarnings: Number(releasedAgg._sum.sellerPayout ?? 0),
                pendingPayouts: Number(pendingAgg._sum.sellerPayout ?? 0),
            },
        };
    }

    async updateMe(userId: string, dto: UpdateSellerDto) {
        const seller = await this.requireSeller(userId);
        const updated = await this.prisma.seller.update({
            where: { id: seller.id },
            data: {
                ...(dto.displayName !== undefined ? { displayName: dto.displayName } : {}),
                ...(dto.businessName !== undefined ? { businessName: dto.businessName } : {}),
                ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
                ...(dto.logo !== undefined ? { logo: dto.logo } : {}),
                ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
                ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode.trim() } : {}),
                ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
                ...(dto.state !== undefined ? { state: dto.state.trim() } : {}),
            },
        });
        await this.marketplace.invalidateCache();
        return updated;
    }

    // ─── Stripe Connect Onboarding ──────────────────────────────────────

    async createStripeOnboardLink(userId: string) {
        const seller = await this.requireApprovedSeller(userId);
        if (!this.stripe.isConfigured) {
            throw new BadRequestException("Stripe Connect is not configured in this environment");
        }

        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { email: true },
        });
        if (!user) throw new NotFoundException("User not found");

        let accountId = seller.stripeAccountId;
        if (!accountId) {
            const account = await this.stripe.createExpressAccount({
                email: user.email,
                sellerId: seller.id,
                type: seller.type,
            });
            accountId = account.id;
            await this.prisma.seller.update({
                where: { id: seller.id },
                data: { stripeAccountId: accountId },
            });
        }

        const frontendUrl = this.config.get<string>("frontendUrl") || "http://localhost:4000";
        const link = await this.stripe.createAccountLink({
            accountId,
            returnUrl: `${frontendUrl}/sell/dashboard?stripe=return`,
            refreshUrl: `${frontendUrl}/sell/dashboard?stripe=refresh`,
        });

        return { url: link.url };
    }

    async getStripeStatus(userId: string) {
        const seller = await this.requireSeller(userId);
        if (!seller.stripeAccountId || !this.stripe.isConfigured) {
            return {
                connected: false,
                payoutsEnabled: false,
                chargesEnabled: false,
                detailsSubmitted: false,
            };
        }

        try {
            const account = await this.stripe.retrieveAccount(seller.stripeAccountId);
            const payoutsEnabled = Boolean(account.payouts_enabled);
            if (payoutsEnabled !== seller.payoutsEnabled) {
                await this.prisma.seller.update({
                    where: { id: seller.id },
                    data: { payoutsEnabled },
                });
            }
            return {
                connected: true,
                payoutsEnabled,
                chargesEnabled: Boolean(account.charges_enabled),
                detailsSubmitted: Boolean(account.details_submitted),
            };
        } catch (error) {
            this.logger.warn(`Failed to retrieve Stripe account ${seller.stripeAccountId}: ${(error as Error).message}`);
            return {
                connected: true,
                payoutsEnabled: seller.payoutsEnabled,
                chargesEnabled: false,
                detailsSubmitted: false,
            };
        }
    }

    // ─── Seller Listings (Kits) ─────────────────────────────────────────

    async listKits(userId: string) {
        const seller = await this.requireApprovedSeller(userId);
        const items = await this.prisma.kit.findMany({
            where: { sellerId: seller.id },
            include: { holiday: { select: { id: true, name: true, image: true, category: true } } },
            orderBy: { createdAt: "desc" },
        });
        return { items };
    }

    async getKit(userId: string, id: string) {
        const seller = await this.requireApprovedSeller(userId);
        const kit = await this.prisma.kit.findUnique({
            where: { id },
            include: { holiday: { select: { id: true, name: true, image: true, category: true } } },
        });
        if (!kit || kit.sellerId !== seller.id) throw new NotFoundException("Listing not found");
        return kit;
    }

    async createKit(userId: string, dto: CreateSellerKitDto) {
        const seller = await this.requireApprovedSeller(userId);

        const holiday = await this.prisma.holiday.findUnique({ where: { id: dto.holidayId }, select: { id: true } });
        if (!holiday) throw new NotFoundException("Holiday not found");

        await this.validateKitPricingAndFulfillment({
            tier: dto.tier,
            price30Day: dto.price30Day,
            price60Day: dto.price60Day,
            deposit: dto.deposit,
            offersShipping: dto.offersShipping ?? true,
            offersPickup: dto.offersPickup ?? false,
            offersLocalDelivery: dto.offersLocalDelivery ?? false,
            shippingFee: dto.shippingFee ?? null,
            localDeliveryFee: dto.localDeliveryFee ?? null,
        });

        const sku = `MKT-${seller.id.slice(-4).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;

        const created = await this.prisma.kit.create({
            data: {
                sku,
                sellerId: seller.id,
                holidayId: dto.holidayId,
                tier: dto.tier,
                title: dto.title,
                description: dto.description ?? null,
                includedItems: dto.includedItems ?? [],
                images: dto.images ?? [],
                sellerStock: dto.sellerStock ?? 1,
                price30Day: dto.price30Day,
                price60Day: dto.price60Day,
                deposit: dto.deposit,
                offersShipping: dto.offersShipping ?? true,
                offersPickup: dto.offersPickup ?? false,
                offersLocalDelivery: dto.offersLocalDelivery ?? false,
                shippingFee: dto.shippingFee ?? null,
                localDeliveryFee: dto.localDeliveryFee ?? null,
                localDeliveryRadiusMiles: dto.localDeliveryRadiusMiles ?? null,
                status: "DRAFT",
                moderationStatus: "DRAFT",
                addOnsEnabled: false,
            },
            include: { holiday: { select: { id: true, name: true, image: true } } },
        });
        await this.marketplace.invalidateCache();
        return created;
    }

    async updateKit(userId: string, id: string, dto: UpdateSellerKitDto) {
        const seller = await this.requireApprovedSeller(userId);
        const existing = await this.prisma.kit.findUnique({ where: { id } });
        if (!existing || existing.sellerId !== seller.id) {
            throw new NotFoundException("Listing not found");
        }

        if (dto.holidayId) {
            const holiday = await this.prisma.holiday.findUnique({ where: { id: dto.holidayId }, select: { id: true } });
            if (!holiday) throw new NotFoundException("Holiday not found");
        }

        const nextTier = dto.tier ?? existing.tier;
        const nextPrice30 = dto.price30Day ?? Number(existing.price30Day);
        const nextPrice60 = dto.price60Day ?? Number(existing.price60Day);
        const nextDeposit = dto.deposit ?? Number(existing.deposit);
        const nextOffersShipping = dto.offersShipping ?? existing.offersShipping;
        const nextOffersPickup = dto.offersPickup ?? existing.offersPickup;
        const nextOffersLocalDelivery = dto.offersLocalDelivery ?? existing.offersLocalDelivery;
        const nextShippingFee =
            dto.shippingFee !== undefined ? dto.shippingFee : existing.shippingFee ? Number(existing.shippingFee) : null;
        const nextLocalDeliveryFee =
            dto.localDeliveryFee !== undefined
                ? dto.localDeliveryFee
                : existing.localDeliveryFee
                  ? Number(existing.localDeliveryFee)
                  : null;

        await this.validateKitPricingAndFulfillment({
            tier: nextTier,
            price30Day: nextPrice30,
            price60Day: nextPrice60,
            deposit: nextDeposit,
            offersShipping: nextOffersShipping,
            offersPickup: nextOffersPickup,
            offersLocalDelivery: nextOffersLocalDelivery,
            shippingFee: nextShippingFee,
            localDeliveryFee: nextLocalDeliveryFee,
        });

        const contentOrPriceChanged =
            dto.holidayId !== undefined ||
            dto.tier !== undefined ||
            dto.title !== undefined ||
            dto.description !== undefined ||
            dto.includedItems !== undefined ||
            dto.images !== undefined ||
            dto.price30Day !== undefined ||
            dto.price60Day !== undefined ||
            dto.deposit !== undefined ||
            dto.offersShipping !== undefined ||
            dto.offersPickup !== undefined ||
            dto.offersLocalDelivery !== undefined ||
            dto.shippingFee !== undefined ||
            dto.localDeliveryFee !== undefined;

        const nextModerationStatus =
            existing.moderationStatus === "APPROVED" && contentOrPriceChanged ? "PENDING_REVIEW" : existing.moderationStatus;

        const updated = await this.prisma.kit.update({
            where: { id },
            data: {
                ...(dto.holidayId !== undefined ? { holidayId: dto.holidayId } : {}),
                ...(dto.tier !== undefined ? { tier: dto.tier } : {}),
                ...(dto.title !== undefined ? { title: dto.title } : {}),
                ...(dto.description !== undefined ? { description: dto.description } : {}),
                ...(dto.includedItems !== undefined ? { includedItems: dto.includedItems } : {}),
                ...(dto.images !== undefined ? { images: dto.images } : {}),
                ...(dto.sellerStock !== undefined ? { sellerStock: dto.sellerStock } : {}),
                ...(dto.price30Day !== undefined ? { price30Day: dto.price30Day } : {}),
                ...(dto.price60Day !== undefined ? { price60Day: dto.price60Day } : {}),
                ...(dto.deposit !== undefined ? { deposit: dto.deposit } : {}),
                ...(dto.offersShipping !== undefined ? { offersShipping: dto.offersShipping } : {}),
                ...(dto.offersPickup !== undefined ? { offersPickup: dto.offersPickup } : {}),
                ...(dto.offersLocalDelivery !== undefined ? { offersLocalDelivery: dto.offersLocalDelivery } : {}),
                ...(dto.shippingFee !== undefined ? { shippingFee: dto.shippingFee } : {}),
                ...(dto.localDeliveryFee !== undefined ? { localDeliveryFee: dto.localDeliveryFee } : {}),
                ...(dto.localDeliveryRadiusMiles !== undefined ? { localDeliveryRadiusMiles: dto.localDeliveryRadiusMiles } : {}),
                moderationStatus: nextModerationStatus,
                ...(nextModerationStatus === "PENDING_REVIEW" ? { status: "DRAFT" } : {}),
            },
            include: { holiday: { select: { id: true, name: true, image: true } } },
        });
        await this.marketplace.invalidateCache();
        return updated;
    }

    async deleteKit(userId: string, id: string) {
        const seller = await this.requireApprovedSeller(userId);
        const existing = await this.prisma.kit.findUnique({ where: { id }, select: { id: true, sellerId: true } });
        if (!existing || existing.sellerId !== seller.id) {
            throw new NotFoundException("Listing not found");
        }
        const deleted = await this.prisma.kit.delete({ where: { id } });
        await this.marketplace.invalidateCache();
        return deleted;
    }

    async submitKit(userId: string, id: string) {
        const seller = await this.requireApprovedSeller(userId);
        const existing = await this.prisma.kit.findUnique({ where: { id } });
        if (!existing || existing.sellerId !== seller.id) {
            throw new NotFoundException("Listing not found");
        }
        if (existing.moderationStatus !== "DRAFT" && existing.moderationStatus !== "REJECTED") {
            throw new BadRequestException(`Cannot submit listing in ${existing.moderationStatus} status`);
        }

        const settings = await this.getSettings();
        if (settings.marketplaceScope === "LOCAL") {
            const prefix = seller.postalCode.trim().slice(0, 3);
            const activeRegions = await this.prisma.marketplaceRegion.findMany({
                where: { isActive: true },
                select: { zipPrefixes: true },
            });
            const inRegion = activeRegions.some((r) => r.zipPrefixes.includes(prefix));
            if (!inRegion) {
                throw new BadRequestException(
                    "Your seller ZIP code is not in an active marketplace region while marketplace scope is LOCAL",
                );
            }
        }

        const submitted = await this.prisma.kit.update({
            where: { id },
            data: {
                moderationStatus: "PENDING_REVIEW",
                rejectionReason: null,
            },
            include: { holiday: { select: { id: true, name: true, image: true } } },
        });
        await this.marketplace.invalidateCache();
        return submitted;
    }

    // ─── Seller Orders & Fulfillment ────────────────────────────────────

    async listOrders(userId: string) {
        const seller = await this.requireApprovedSeller(userId);
        const items = await this.prisma.order.findMany({
            where: { sellerId: seller.id },
            include: {
                kit: { select: { id: true, sku: true, tier: true, title: true, images: true } },
                holiday: { select: { id: true, name: true } },
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        address: {
                            select: {
                                name: true,
                                phone: true,
                                streetLine1: true,
                                streetLine2: true,
                                city: true,
                                state: true,
                                postalCode: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });
        return { items };
    }

    async shipOrder(userId: string, orderId: string, dto: ShipSellerOrderDto) {
        const seller = await this.requireApprovedSeller(userId);
        const order = await this.prisma.order.findUnique({ where: { id: orderId } });
        if (!order || order.sellerId !== seller.id) {
            throw new NotFoundException("Order not found");
        }
        if (order.paymentStatus !== ("PAID" as PaymentStatus)) {
            throw new BadRequestException("Cannot ship an unpaid order");
        }
        if (order.status !== ("PENDING" as OrderStatus) && order.status !== ("RESERVED" as OrderStatus)) {
            throw new BadRequestException(`Cannot ship order in ${order.status} status`);
        }

        return this.prisma.order.update({
            where: { id: orderId },
            data: {
                status: "SHIPPED",
                shippedAt: new Date(),
                trackingNumber: dto.trackingNumber,
                trackingUrl: dto.trackingUrl ?? null,
            },
        });
    }

    async markDelivered(userId: string, orderId: string) {
        const seller = await this.requireApprovedSeller(userId);
        const [order, settings] = await Promise.all([this.prisma.order.findUnique({ where: { id: orderId } }), this.getSettings()]);
        if (!order || order.sellerId !== seller.id) {
            throw new NotFoundException("Order not found");
        }
        if (order.paymentStatus !== ("PAID" as PaymentStatus)) {
            throw new BadRequestException("Order payment is not confirmed");
        }

        const canMarkDelivered =
            order.status === ("SHIPPED" as OrderStatus) ||
            (order.fulfillmentMethod === "PICKUP" &&
                (order.status === ("PENDING" as OrderStatus) || order.status === ("RESERVED" as OrderStatus)));
        if (!canMarkDelivered) {
            throw new BadRequestException(`Cannot mark order in ${order.status} status as delivered`);
        }

        const now = new Date();
        const payoutReleaseAt = new Date(now.getTime() + settings.payoutDelayDays * 24 * 60 * 60 * 1000);
        const payoutStatus = seller.completedOrders < settings.newSellerHoldOrders ? "HELD" : "SCHEDULED";

        return this.prisma.order.update({
            where: { id: orderId },
            data: {
                status: "DELIVERED",
                deliveredAt: now,
                payoutReleaseAt,
                payoutStatus,
            },
        });
    }

    async inspectOrder(userId: string, orderId: string, dto: InspectSellerOrderDto) {
        const seller = await this.requireApprovedSeller(userId);
        const [order, settings] = await Promise.all([this.prisma.order.findUnique({ where: { id: orderId } }), this.getSettings()]);
        if (!order || order.sellerId !== seller.id) {
            throw new NotFoundException("Order not found");
        }

        const allowedStatuses: OrderStatus[] = ["DELIVERED", "RETURN_REQUESTED", "RETURN_IN_TRANSIT", "RETURN_RECEIVED"];
        if (!allowedStatuses.includes(order.status)) {
            throw new BadRequestException(`Cannot inspect order in ${order.status} status`);
        }

        const deposit = new Prisma.Decimal(order.kitDeposit);
        const forfeit = new Prisma.Decimal(dto.depositForfeitAmount);
        if (forfeit.gt(deposit)) {
            throw new BadRequestException(
                `depositForfeitAmount ($${forfeit.toString()}) cannot exceed kit deposit ($${deposit.toString()})`,
            );
        }

        const refund = deposit.minus(forfeit);
        const refundCents = decimalToCents(refund);
        const now = new Date();

        const updated = await this.prisma.$transaction(async (tx) => {
            const nextSellerPayout = new Prisma.Decimal(order.sellerPayout).plus(forfeit);
            const nextPayoutStatus = order.payoutStatus === "HELD" ? "SCHEDULED" : order.payoutStatus;
            const nextPayoutReleaseAt = order.payoutReleaseAt ?? new Date(now.getTime() + settings.payoutDelayDays * 24 * 60 * 60 * 1000);

            const updatedOrder = await tx.order.update({
                where: { id: orderId },
                data: {
                    status: "COMPLETED",
                    inspectedAt: now,
                    completedAt: now,
                    inspectionNotes: dto.notes ? `[${dto.condition}] ${dto.notes}` : `[${dto.condition}]`,
                    depositForfeited: forfeit,
                    depositRefunded: refund,
                    sellerPayout: nextSellerPayout,
                    payoutStatus: nextPayoutStatus,
                    payoutReleaseAt: nextPayoutReleaseAt,
                },
            });

            await tx.kit.update({
                where: { id: order.kitId },
                data: { sellerStock: { increment: 1 } },
            });

            await tx.seller.update({
                where: { id: seller.id },
                data: { completedOrders: { increment: 1 } },
            });

            return updatedOrder;
        });

        if (refundCents > 0 && order.stripeChargeId) {
            if (!this.stripe.isConfigured) {
                this.logger.warn(`Skipping deposit refund for order ${order.orderNumber}: Stripe is not configured.`);
            } else {
                try {
                    const refundObj = await this.stripe.client.refunds.create({
                        charge: order.stripeChargeId,
                        amount: refundCents,
                        metadata: { orderId, kind: "marketplace_deposit_refund" },
                    });
                    await this.prisma.order.update({
                        where: { id: orderId },
                        data: { stripeRefundId: refundObj.id },
                    });
                } catch (error) {
                    this.logger.error(`Stripe deposit refund failed for ${order.orderNumber}: ${(error as Error).message}`);
                    throw new BadRequestException(`Inspection saved but Stripe refund failed: ${(error as Error).message}`);
                }
            }
        }

        return updated;
    }

    // ─── Seller Payouts ─────────────────────────────────────────────────

    async listPayouts(userId: string) {
        const seller = await this.requireApprovedSeller(userId);
        const items = await this.prisma.order.findMany({
            where: { sellerId: seller.id, paymentStatus: "PAID" },
            select: {
                id: true,
                orderNumber: true,
                status: true,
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
            },
            orderBy: { createdAt: "desc" },
        });
        return { items };
    }
}
