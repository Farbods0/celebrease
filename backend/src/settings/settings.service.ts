import { MarketplaceService } from "@/marketplace/marketplace.service";
import { PrismaService } from "@/common/services/prisma.service";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { Inject, Injectable } from "@nestjs/common";
import type { Cache } from "cache-manager";
import { UpdateSettingsDto } from "./dto/update-settings.dto";

/** Fields safe to expose publicly (no SMTP credentials, no admin-only data).
 * NOTE: New fields (logoUrl, hero*, tagline, announcement*) are part of a pending migration.
 * Remove `as any` after `prisma generate` is re-run post-migration. */
const PUBLIC_FIELDS: Record<string, boolean> = {
    id: true,
    companyName: true,
    supportEmail: true,
    supportPhone: true,
    websiteUrl: true,
    instagram: true,
    facebook: true,
    tiktok: true,
    logoUrl: true,
    heroTitle: true,
    heroSubtitle: true,
    heroBadgeText: true,
    heroCtaPrimary: true,
    heroCtaSecondary: true,
    tagline: true,
    announcementBanner: true,
    announcementBannerActive: true,
    yearlyDiscountPercent: true,
    aLaCarteStartingPrice: true,
    marketplaceEnabled: true,
    marketplaceScope: true,
};

const PUBLIC_SETTINGS_CACHE_KEY = "settings:public";
const PUBLIC_SETTINGS_TTL_MS = 1000 * 60 * 5; // 5 minutes

@Injectable()
export class SettingsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly marketplace: MarketplaceService,
        @Inject(CACHE_MANAGER) private readonly cache: Cache,
    ) {}

    async get() {
        return this.prisma.siteSettings.upsert({
            where: { id: "singleton" },
            create: { id: "singleton" },
            update: {},
        });
    }

    async getPublic() {
        const cached = await this.cache.get<Record<string, unknown>>(PUBLIC_SETTINGS_CACHE_KEY);
        if (cached) return cached;

        const existing = await this.prisma.siteSettings.findUnique({
            where: { id: "singleton" },
            select: PUBLIC_FIELDS,
        });
        const result =
            existing ??
            (await this.prisma.siteSettings.upsert({
                where: { id: "singleton" },
                create: { id: "singleton" },
                update: {},
                select: PUBLIC_FIELDS,
            }));

        await this.cache.set(PUBLIC_SETTINGS_CACHE_KEY, result, PUBLIC_SETTINGS_TTL_MS);
        return result;
    }

    async update(dto: UpdateSettingsDto) {
        const updated = await this.prisma.siteSettings.upsert({
            where: { id: "singleton" },
            create: { id: "singleton", ...dto },
            update: dto,
        });
        await Promise.all([this.cache.del(PUBLIC_SETTINGS_CACHE_KEY), this.marketplace.invalidateCache()]);
        return updated;
    }
}
