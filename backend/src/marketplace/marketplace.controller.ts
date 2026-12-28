import { KitTier } from "@/generated/prisma/enums";
import { MarketplaceService } from "@/marketplace/marketplace.service";
import { Controller, Get, Param, Query } from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";

@Controller("marketplace")
@AllowAnonymous()
export class MarketplaceController {
    constructor(private readonly marketplace: MarketplaceService) {}

    @Get("config")
    getConfig() {
        return this.marketplace.getConfig();
    }

    @Get("eligibility")
    checkEligibility(@Query("zip") zip?: string) {
        return this.marketplace.checkZipEligibility(zip);
    }

    @Get("kits")
    listKits(@Query("holidayId") holidayId?: string, @Query("tier") tier?: KitTier, @Query("zip") zip?: string) {
        return this.marketplace.listPublicKits({ holidayId, tier, zip });
    }

    @Get("kits/:id")
    getKit(@Param("id") id: string, @Query("zip") zip?: string) {
        return this.marketplace.getPublicKit(id, zip);
    }

    @Get("sellers/:slug")
    getSellerStorefront(@Param("slug") slug: string) {
        return this.marketplace.getSellerStorefront(slug);
    }
}
