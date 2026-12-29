import { KitTier } from "@/generated/prisma/enums";
import { MarketplaceService } from "@/marketplace/marketplace.service";
import { BadRequestException, Controller, Get, Header, Param, Query } from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";

@Controller("marketplace")
@AllowAnonymous()
export class MarketplaceController {
    constructor(private readonly marketplace: MarketplaceService) {}

    @Get("config")
    @Header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60")
    getConfig() {
        return this.marketplace.getConfig();
    }

    @Get("eligibility")
    @Header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60")
    checkEligibility(@Query("zip") zip?: string) {
        return this.marketplace.checkZipEligibility(zip);
    }

    @Get("shipping-rate")
    @Header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120")
    estimateShippingRate(@Query("zip") zip?: string, @Query("tier") tier?: KitTier, @Query("originZip") originZip?: string) {
        if (tier !== undefined && !Object.values(KitTier).includes(tier)) {
            throw new BadRequestException("Invalid kit tier");
        }
        return this.marketplace.estimateShipping({ zip, tier, originZip });
    }

    @Get("kits/:id/shipping-rate")
    @Header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120")
    estimateKitShippingRate(@Param("id") id: string, @Query("zip") zip?: string) {
        return this.marketplace.estimateKitShipping(id, zip);
    }

    @Get("kits")
    @Header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60")
    listKits(@Query("holidayId") holidayId?: string, @Query("tier") tier?: KitTier, @Query("zip") zip?: string) {
        return this.marketplace.listPublicKits({ holidayId, tier, zip });
    }

    @Get("kits/:id")
    @Header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60")
    getKit(@Param("id") id: string, @Query("zip") zip?: string) {
        return this.marketplace.getPublicKit(id, zip);
    }

    @Get("sellers/:slug")
    @Header("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60")
    getSellerStorefront(@Param("slug") slug: string) {
        return this.marketplace.getSellerStorefront(slug);
    }
}
