import { AdminMarketplaceController } from "@/marketplace/admin-marketplace.controller";
import { MarketplaceController } from "@/marketplace/marketplace.controller";
import { MarketplaceService } from "@/marketplace/marketplace.service";
import { PayoutService } from "@/marketplace/payout.service";
import { Module } from "@nestjs/common";

@Module({
    controllers: [MarketplaceController, AdminMarketplaceController],
    providers: [MarketplaceService, PayoutService],
    exports: [MarketplaceService, PayoutService],
})
export class MarketplaceModule {}
