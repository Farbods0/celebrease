import { PrismaService } from "@/common/services/prisma.service";
import { KitTier, MarketplaceScope, ModerationStatus, SellerStatus } from "@/generated/prisma/enums";
import { ModerateListingDto } from "@/marketplace/dto/moderate-listing.dto";
import { UpdatePricingBandsDto } from "@/marketplace/dto/pricing-band.dto";
import { CreateRegionDto, UpdateRegionDto } from "@/marketplace/dto/region.dto";
import { UpdateSellerStatusDto } from "@/marketplace/dto/update-seller-status.dto";
import { estimateShippingRate } from "@/marketplace/shipping-estimator";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Cache } from "cache-manager";

export const MARKETPLACE_CONFIG_CACHE_KEY = "marketplace:config";
export const MARKETPLACE_KITS_CACHE_KEY = "marketplace:public-kits:all:all";
const PUBLIC_CACHE_TTL_MS = 60_000;

@Injectable()
export class MarketplaceService {
    private readonly trackedCacheKeys = new Set<string>([MARKETPLACE_CONFIG_CACHE_KEY, MARKETPLACE_KITS_CACHE_KEY]);

    constructor(
        private readonly prisma: PrismaService,
        @Inject(CACHE_MANAGER) private readonly cache: Cache,
    ) {}

    private async setCached<T>(key: string, value: T, ttl = PUBLIC_CACHE_TTL_MS): Promise<void> {
        this.trackedCacheKeys.add(key);
        await this.cache.set(key, value, ttl);
    }

    async invalidateCache() {
        const keys = Array.from(this.trackedCacheKeys);
        this.trackedCacheKeys.clear();
        this.trackedCacheKeys.add(MARKETPLACE_CONFIG_CACHE_KEY);
        this.trackedCacheKeys.add(MARKETPLACE_KITS_CACHE_KEY);
        await Promise.all(keys.map((key) => this.cache.del(key)));
    }

    private async getSettings() {
        const cacheKey = "marketplace:settings";
        const cached = await this.cache.get<Awaited<ReturnType<typeof this.prisma.siteSettings.upsert>>>(cacheKey);
        if (cached) return cached;

        const existing = await this.prisma.siteSettings.findUnique({
            where: { id: "singleton" },
        });
        const result =
            existing ??
            (await this.prisma.siteSettings.upsert({
                where: { id: "singleton" },
                create: { id: "singleton" },
                update: {},
            }));
        await this.setCached(cacheKey, result, PUBLIC_CACHE_TTL_MS);
        return result;
    }

    async checkZipEligibility(zip?: string) {
        const prefix = zip ? zip.trim().slice(0, 3) : "";
        if (prefix.length < 3) {
            return { inRegion: false, regionName: null };
        }
        const regions = await this.prisma.marketplaceRegion.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
        });
        const matched = regions.find((r) => r.zipPrefixes.includes(prefix));
        return {
            inRegion: Boolean(matched),
            regionName: matched?.name ?? null,
        };
    }

    private isKitBookableForZip(
        scope: MarketplaceScope,
        activeRegions: { id: string; zipPrefixes: string[] }[],
        kit: { offersShipping: boolean; offersPickup: boolean; offersLocalDelivery: boolean; seller: { postalCode: string } | null },
        zip?: string,
    ): boolean {
        const clean = zip?.trim() ?? "";
        if (!clean) return true;
        const buyerPrefix = clean.slice(0, 3);
        const sellerPrefix = kit.seller?.postalCode?.trim().slice(0, 3) ?? "";
        const buyerRegion =
            buyerPrefix.length < 3
                ? activeRegions.find((r) => r.zipPrefixes.some((p) => p.startsWith(buyerPrefix)))
                : activeRegions.find((r) => r.zipPrefixes.includes(buyerPrefix));
        const sellerRegion = activeRegions.find((r) => r.zipPrefixes.includes(sellerPrefix));

        if (scope === "LOCAL") {
            if (!buyerRegion) return false;
            if (kit.offersShipping) return true;
            return Boolean(sellerRegion && buyerRegion.id === sellerRegion.id);
        }

        // NATIONWIDE
        if (kit.offersShipping) return true;
        return Boolean(buyerRegion && sellerRegion && buyerRegion.id === sellerRegion.id);
    }

    // ─── Public ──────────────────────────────────────────────────────────

    async getConfig() {
        const cached = await this.cache.get<Record<string, unknown>>(MARKETPLACE_CONFIG_CACHE_KEY);
        if (cached) return cached;

        const [settings, regions, pricingBands] = await Promise.all([
            this.getSettings(),
            this.prisma.marketplaceRegion.findMany({
                where: { isActive: true },
                orderBy: { sortOrder: "asc" },
                select: { id: true, name: true, zipPrefixes: true },
            }),
            this.prisma.pricingBand.findMany({
                orderBy: { min30: "asc" },
            }),
        ]);

        const payload = {
            enabled: settings.marketplaceEnabled,
            scope: settings.marketplaceScope,
            regions,
            applicationsOpen: settings.sellerApplicationsOpen,
            fees: {
                buyerFeePct: settings.buyerFeePct,
                buyerFeeMin: settings.buyerFeeMin,
                maxShippingFee: settings.maxShippingFee,
                sellerCommissionPct: settings.sellerCommissionPct,
            },
            pricingBands,
        };
        await this.setCached(MARKETPLACE_CONFIG_CACHE_KEY, payload, PUBLIC_CACHE_TTL_MS);
        return payload;
    }

    async listPublicKits(query: { holidayId?: string; tier?: KitTier; zip?: string }) {
        const hasZip = Boolean(query.zip?.trim());
        const cacheKey = `marketplace:public-kits:${query.holidayId ?? "all"}:${query.tier ?? "all"}`;
        if (!hasZip) {
            const cached = await this.cache.get<{ items: unknown[] }>(cacheKey);
            if (cached) return cached;
        }

        const settings = await this.getSettings();
        if (!settings.marketplaceEnabled) {
            return { items: [] };
        }

        const [kits, activeRegions] = await Promise.all([
            this.prisma.kit.findMany({
                where: {
                    sellerId: { not: null },
                    moderationStatus: "APPROVED",
                    status: { in: ["ACTIVE", "LOW_STOCK"] },
                    sellerStock: { gt: 0 },
                    seller: { status: "APPROVED" },
                    ...(query.holidayId ? { holidayId: query.holidayId } : {}),
                    ...(query.tier ? { tier: query.tier } : {}),
                },
                include: {
                    holiday: { select: { id: true, name: true, image: true, category: true } },
                    seller: {
                        select: {
                            id: true,
                            displayName: true,
                            slug: true,
                            city: true,
                            state: true,
                            type: true,
                            postalCode: true,
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
            this.prisma.marketplaceRegion.findMany({
                where: { isActive: true },
                select: { id: true, zipPrefixes: true },
            }),
        ]);

        const items = kits.map((kit) => ({
            ...kit,
            bookableForZip: this.isKitBookableForZip(settings.marketplaceScope, activeRegions, kit, query.zip),
        }));

        const result = { items };
        if (!hasZip) {
            await this.setCached(cacheKey, result, PUBLIC_CACHE_TTL_MS);
        }
        return result;
    }

    async getPublicKit(id: string, zip?: string) {
        const hasZip = Boolean(zip?.trim());
        const cacheKey = `marketplace:public-kit:${id}`;
        if (!hasZip) {
            const cached = await this.cache.get<Record<string, unknown>>(cacheKey);
            if (cached) return cached;
        }

        const settings = await this.getSettings();
        if (!settings.marketplaceEnabled) {
            throw new NotFoundException("Marketplace kit not found");
        }

        const kit = await this.prisma.kit.findFirst({
            where: {
                id,
                sellerId: { not: null },
                moderationStatus: "APPROVED",
                status: { in: ["ACTIVE", "LOW_STOCK"] },
                seller: { status: "APPROVED" },
            },
            include: {
                holiday: { select: { id: true, name: true, image: true, category: true } },
                seller: {
                    select: {
                        id: true,
                        displayName: true,
                        slug: true,
                        city: true,
                        state: true,
                        type: true,
                        bio: true,
                        logo: true,
                        postalCode: true,
                    },
                },
            },
        });
        if (!kit) throw new NotFoundException("Marketplace kit not found");

        const activeRegions = await this.prisma.marketplaceRegion.findMany({
            where: { isActive: true },
            select: { id: true, zipPrefixes: true },
        });

        const result = {
            ...kit,
            bookableForZip: this.isKitBookableForZip(settings.marketplaceScope, activeRegions, kit, zip),
        };
        if (!hasZip) {
            await this.setCached(cacheKey, result, PUBLIC_CACHE_TTL_MS);
        }
        return result;
    }

    async getSellerStorefront(slug: string) {
        const cacheKey = `marketplace:seller:${slug}`;
        const cached = await this.cache.get<Record<string, unknown>>(cacheKey);
        if (cached) return cached;

        const settings = await this.getSettings();
        if (!settings.marketplaceEnabled) {
            throw new NotFoundException("Seller not found");
        }

        const seller = await this.prisma.seller.findFirst({
            where: { slug, status: "APPROVED" },
            select: {
                id: true,
                type: true,
                displayName: true,
                slug: true,
                businessName: true,
                bio: true,
                logo: true,
                city: true,
                state: true,
                completedOrders: true,
                createdAt: true,
            },
        });
        if (!seller) throw new NotFoundException("Seller not found");

        const kits = await this.prisma.kit.findMany({
            where: {
                sellerId: seller.id,
                moderationStatus: "APPROVED",
                status: { in: ["ACTIVE", "LOW_STOCK"] },
                sellerStock: { gt: 0 },
            },
            include: {
                holiday: { select: { id: true, name: true, image: true, category: true } },
            },
            orderBy: { createdAt: "desc" },
        });

        const result = { seller, kits };
        await this.setCached(cacheKey, result, PUBLIC_CACHE_TTL_MS);
        return result;
    }

    // ─── Admin: Sellers ──────────────────────────────────────────────────

    async adminListSellers(status?: SellerStatus) {
        const items = await this.prisma.seller.findMany({
            where: status ? { status } : undefined,
            include: {
                user: { select: { id: true, name: true, email: true, role: true } },
                _count: { select: { kits: true, orders: true } },
            },
            orderBy: { createdAt: "desc" },
        });
        return { items };
    }

    async adminGetSeller(id: string) {
        const seller = await this.prisma.seller.findUnique({
            where: { id },
            include: {
                user: { select: { id: true, name: true, email: true, role: true } },
                kits: {
                    include: { holiday: { select: { id: true, name: true } } },
                    orderBy: { createdAt: "desc" },
                },
                _count: { select: { orders: true } },
            },
        });
        if (!seller) throw new NotFoundException("Seller not found");
        return seller;
    }

    async adminUpdateSeller(id: string, dto: UpdateSellerStatusDto) {
        const seller = await this.prisma.seller.findUnique({
            where: { id },
            include: { user: { select: { id: true, role: true } } },
        });
        if (!seller) throw new NotFoundException("Seller not found");

        const result = await this.prisma.$transaction(async (tx) => {
            const updated = await tx.seller.update({
                where: { id },
                data: {
                    ...(dto.status !== undefined ? { status: dto.status } : {}),
                    ...(dto.rejectionReason !== undefined ? { rejectionReason: dto.rejectionReason } : {}),
                    ...(dto.commissionOverride !== undefined ? { commissionOverride: dto.commissionOverride } : {}),
                },
                include: { user: { select: { id: true, name: true, email: true, role: true } } },
            });

            if (dto.status === "APPROVED" && seller.user.role === "user") {
                await tx.user.update({
                    where: { id: seller.user.id },
                    data: { role: "seller" },
                });
                updated.user.role = "seller";
            }

            return updated;
        });
        await this.invalidateCache();
        return result;
    }

    // ─── Admin: Listings Moderation ──────────────────────────────────────

    async adminListListings(status?: ModerationStatus) {
        const items = await this.prisma.kit.findMany({
            where: {
                sellerId: { not: null },
                ...(status ? { moderationStatus: status } : {}),
            },
            include: {
                holiday: { select: { id: true, name: true } },
                seller: { select: { id: true, displayName: true, slug: true, city: true, state: true, status: true } },
            },
            orderBy: { updatedAt: "desc" },
        });
        return { items };
    }

    async adminModerateListing(id: string, dto: ModerateListingDto) {
        const kit = await this.prisma.kit.findFirst({
            where: { id, sellerId: { not: null } },
            select: {
                id: true,
                offersShipping: true,
                offersPickup: true,
                offersLocalDelivery: true,
            },
        });
        if (!kit) throw new NotFoundException("Seller listing not found");

        if (dto.moderationStatus === "REJECTED" && !dto.rejectionReason?.trim()) {
            throw new BadRequestException("A rejection reason is required when rejecting a listing");
        }

        if (dto.offersLocalDelivery === false && !kit.offersShipping && !kit.offersPickup) {
            throw new BadRequestException("Listing must keep at least one active fulfillment option (Shipping or Local Pickup).");
        }

        const updateData: Record<string, unknown> = {};
        if (dto.moderationStatus !== undefined) {
            updateData.moderationStatus = dto.moderationStatus;
            updateData.rejectionReason = dto.moderationStatus === "REJECTED" ? dto.rejectionReason : null;
            updateData.status = dto.moderationStatus === "APPROVED" ? "ACTIVE" : "DRAFT";
        }
        if (dto.offersLocalDelivery !== undefined) {
            updateData.offersLocalDelivery = dto.offersLocalDelivery;
            if (dto.offersLocalDelivery) {
                updateData.localDeliveryRadiusMiles = dto.localDeliveryRadiusMiles ?? 25;
            } else {
                updateData.localDeliveryFee = null;
                updateData.localDeliveryRadiusMiles = null;
            }
        }
        if (dto.localDeliveryFee !== undefined && dto.offersLocalDelivery !== false) {
            updateData.localDeliveryFee = dto.localDeliveryFee;
            if (dto.localDeliveryRadiusMiles !== undefined) {
                updateData.localDeliveryRadiusMiles = dto.localDeliveryRadiusMiles;
            }
        }

        const updated = await this.prisma.kit.update({
            where: { id },
            data: updateData,
            include: {
                holiday: { select: { id: true, name: true } },
                seller: { select: { id: true, displayName: true, slug: true } },
            },
        });
        await this.invalidateCache();
        return updated;
    }

    // ─── Admin: Pricing Bands ────────────────────────────────────────────

    async getPricingBands() {
        const items = await this.prisma.pricingBand.findMany({ orderBy: { min30: "asc" } });
        return { items };
    }

    async updatePricingBands(dto: UpdatePricingBandsDto) {
        for (const b of dto.bands) {
            if (b.min30 > b.max30) throw new BadRequestException(`${b.tier}: min30 cannot exceed max30`);
            if (b.min60 > b.max60) throw new BadRequestException(`${b.tier}: min60 cannot exceed max60`);
            if (b.minDeposit > b.maxDeposit) throw new BadRequestException(`${b.tier}: minDeposit cannot exceed maxDeposit`);
        }

        const results = await this.prisma.$transaction(
            dto.bands.map((b) =>
                this.prisma.pricingBand.upsert({
                    where: { tier: b.tier },
                    create: {
                        tier: b.tier,
                        min30: b.min30,
                        max30: b.max30,
                        min60: b.min60,
                        max60: b.max60,
                        minDeposit: b.minDeposit,
                        maxDeposit: b.maxDeposit,
                        maxLocalDeliveryFee: b.maxLocalDeliveryFee,
                    },
                    update: {
                        min30: b.min30,
                        max30: b.max30,
                        min60: b.min60,
                        max60: b.max60,
                        minDeposit: b.minDeposit,
                        maxDeposit: b.maxDeposit,
                        maxLocalDeliveryFee: b.maxLocalDeliveryFee,
                    },
                }),
            ),
        );

        await this.invalidateCache();
        return { items: results };
    }

    // ─── Admin: Regions ──────────────────────────────────────────────────

    async listRegions() {
        const items = await this.prisma.marketplaceRegion.findMany({
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        });
        return { items };
    }

    async createRegion(dto: CreateRegionDto) {
        const existing = await this.prisma.marketplaceRegion.findUnique({ where: { name: dto.name } });
        if (existing) throw new ConflictException(`Region "${dto.name}" already exists`);

        const created = await this.prisma.marketplaceRegion.create({
            data: {
                name: dto.name,
                zipPrefixes: dto.zipPrefixes.map((p) => p.trim().slice(0, 3)).filter(Boolean),
                isActive: dto.isActive ?? true,
                sortOrder: dto.sortOrder ?? 0,
            },
        });
        await this.invalidateCache();
        return created;
    }

    async updateRegion(id: string, dto: UpdateRegionDto) {
        const region = await this.prisma.marketplaceRegion.findUnique({ where: { id } });
        if (!region) throw new NotFoundException("Region not found");

        const updated = await this.prisma.marketplaceRegion.update({
            where: { id },
            data: {
                ...(dto.name !== undefined ? { name: dto.name } : {}),
                ...(dto.zipPrefixes !== undefined ? { zipPrefixes: dto.zipPrefixes.map((p) => p.trim().slice(0, 3)).filter(Boolean) } : {}),
                ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
                ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
            },
        });
        await this.invalidateCache();
        return updated;
    }

    async deleteRegion(id: string) {
        const region = await this.prisma.marketplaceRegion.findUnique({ where: { id } });
        if (!region) throw new NotFoundException("Region not found");
        const deleted = await this.prisma.marketplaceRegion.delete({ where: { id } });
        await this.invalidateCache();
        return deleted;
    }

    async estimateShipping(params: { zip?: string; tier?: KitTier; originZip?: string }) {
        return estimateShippingRate(params);
    }

    async estimateKitShipping(id: string, zip?: string) {
        const kit = await this.prisma.kit.findFirst({
            where: {
                id,
                sellerId: { not: null },
                moderationStatus: "APPROVED",
                status: { in: ["ACTIVE", "LOW_STOCK"] },
                seller: { status: "APPROVED" },
            },
            select: {
                id: true,
                tier: true,
                offersShipping: true,
                offersPickup: true,
                offersLocalDelivery: true,
                shippingFee: true,
                seller: { select: { postalCode: true } },
            },
        });
        if (!kit) throw new NotFoundException("Marketplace kit not found");

        const [eligibility, shippingEstimate] = await Promise.all([
            this.checkZipEligibility(zip),
            estimateShippingRate({
                zip,
                tier: kit.tier,
                originZip: kit.seller?.postalCode ?? "94107",
            }),
        ]);
        return { eligibility, shippingEstimate };
    }
}
