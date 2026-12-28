import { ApplySellerDto } from "@/seller/dto/apply-seller.dto";
import { CreateSellerKitDto, UpdateSellerKitDto } from "@/seller/dto/seller-kit.dto";
import { InspectSellerOrderDto, ShipSellerOrderDto } from "@/seller/dto/seller-order.dto";
import { UpdateSellerDto } from "@/seller/dto/update-seller.dto";
import { SellerService } from "@/seller/seller.service";
import { UploadService } from "@/upload/upload.service";
import { Body, Controller, Delete, Get, Param, Patch, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";

@Controller("seller")
export class SellerController {
    constructor(
        private readonly seller: SellerService,
        private readonly uploadService: UploadService,
    ) {}

    @Post("apply")
    apply(@Session() session: UserSession, @Body() dto: ApplySellerDto) {
        return this.seller.apply(session.user.id, dto);
    }

    @Get("me")
    getMe(@Session() session: UserSession) {
        return this.seller.getMe(session.user.id);
    }

    @Patch("me")
    updateMe(@Session() session: UserSession, @Body() dto: UpdateSellerDto) {
        return this.seller.updateMe(session.user.id, dto);
    }

    @Post("stripe/onboard")
    onboardStripe(@Session() session: UserSession) {
        return this.seller.createStripeOnboardLink(session.user.id);
    }

    @Get("stripe/status")
    getStripeStatus(@Session() session: UserSession) {
        return this.seller.getStripeStatus(session.user.id);
    }

    @Get("kits")
    listKits(@Session() session: UserSession) {
        return this.seller.listKits(session.user.id);
    }

    @Post("kits")
    createKit(@Session() session: UserSession, @Body() dto: CreateSellerKitDto) {
        return this.seller.createKit(session.user.id, dto);
    }

    @Get("kits/:id")
    getKit(@Session() session: UserSession, @Param("id") id: string) {
        return this.seller.getKit(session.user.id, id);
    }

    @Patch("kits/:id")
    updateKit(@Session() session: UserSession, @Param("id") id: string, @Body() dto: UpdateSellerKitDto) {
        return this.seller.updateKit(session.user.id, id, dto);
    }

    @Delete("kits/:id")
    deleteKit(@Session() session: UserSession, @Param("id") id: string) {
        return this.seller.deleteKit(session.user.id, id);
    }

    @Post("kits/:id/submit")
    submitKit(@Session() session: UserSession, @Param("id") id: string) {
        return this.seller.submitKit(session.user.id, id);
    }

    @Post("upload")
    @UseInterceptors(FileInterceptor("file"))
    uploadImage(@UploadedFile() file: Express.Multer.File) {
        return this.uploadService.uploadImage(file, "marketplace");
    }

    @Get("orders")
    listOrders(@Session() session: UserSession) {
        return this.seller.listOrders(session.user.id);
    }

    @Patch("orders/:id/ship")
    shipOrder(@Session() session: UserSession, @Param("id") id: string, @Body() dto: ShipSellerOrderDto) {
        return this.seller.shipOrder(session.user.id, id, dto);
    }

    @Patch("orders/:id/delivered")
    markDelivered(@Session() session: UserSession, @Param("id") id: string) {
        return this.seller.markDelivered(session.user.id, id);
    }

    @Post("orders/:id/inspect")
    inspectOrder(@Session() session: UserSession, @Param("id") id: string, @Body() dto: InspectSellerOrderDto) {
        return this.seller.inspectOrder(session.user.id, id, dto);
    }

    @Get("payouts")
    listPayouts(@Session() session: UserSession) {
        return this.seller.listPayouts(session.user.id);
    }
}
