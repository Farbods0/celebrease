import { ModerationStatus, SellerStatus } from "@/generated/prisma/enums";
import { ModerateListingDto } from "@/marketplace/dto/moderate-listing.dto";
import { UpdatePricingBandsDto } from "@/marketplace/dto/pricing-band.dto";
import { CreateRegionDto, UpdateRegionDto } from "@/marketplace/dto/region.dto";
import { UpdateSellerStatusDto } from "@/marketplace/dto/update-seller-status.dto";
import { MarketplaceService } from "@/marketplace/marketplace.service";
import { PayoutService } from "@/marketplace/payout.service";
import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { Roles } from "@thallesp/nestjs-better-auth";

@Controller("admin/marketplace")
@Roles(["developer", "admin", "superadmin"])
export class AdminMarketplaceController {
    constructor(
        private readonly marketplace: MarketplaceService,
        private readonly payouts: PayoutService,
    ) {}

    @Get("sellers")
    listSellers(@Query("status") status?: SellerStatus) {
        return this.marketplace.adminListSellers(status);
    }

    @Get("sellers/:id")
    getSeller(@Param("id") id: string) {
        return this.marketplace.adminGetSeller(id);
    }

    @Patch("sellers/:id")
    updateSeller(@Param("id") id: string, @Body() dto: UpdateSellerStatusDto) {
        return this.marketplace.adminUpdateSeller(id, dto);
    }

    @Get("listings")
    listListings(@Query("status") status?: ModerationStatus) {
        return this.marketplace.adminListListings(status);
    }

    @Patch("listings/:id")
    moderateListing(@Param("id") id: string, @Body() dto: ModerateListingDto) {
        return this.marketplace.adminModerateListing(id, dto);
    }

    @Get("pricing-bands")
    getPricingBands() {
        return this.marketplace.getPricingBands();
    }

    @Put("pricing-bands")
    updatePricingBands(@Body() dto: UpdatePricingBandsDto) {
        return this.marketplace.updatePricingBands(dto);
    }

    @Get("regions")
    listRegions() {
        return this.marketplace.listRegions();
    }

    @Post("regions")
    createRegion(@Body() dto: CreateRegionDto) {
        return this.marketplace.createRegion(dto);
    }

    @Patch("regions/:id")
    updateRegion(@Param("id") id: string, @Body() dto: UpdateRegionDto) {
        return this.marketplace.updateRegion(id, dto);
    }

    @Delete("regions/:id")
    deleteRegion(@Param("id") id: string) {
        return this.marketplace.deleteRegion(id);
    }

    @Get("payouts")
    @Roles(["admin", "superadmin"])
    listPayouts() {
        return this.payouts.listPayouts();
    }

    @Post("payouts/:orderId/release")
    @Roles(["admin", "superadmin"])
    releasePayout(@Param("orderId") orderId: string) {
        return this.payouts.releaseOrderPayout(orderId);
    }
}
