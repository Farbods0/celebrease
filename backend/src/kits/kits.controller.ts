import { CreateKitDto } from "@/kits/dto/create-kit.dto";
import { AddKitItemDto, AddKitPreviewItemDto, ReorderKitPreviewItemsDto } from "@/kits/dto/kit-item.dto";
import { UpdateKitDto } from "@/kits/dto/update-kit.dto";
import { KitsService } from "@/kits/kits.service";
import { KitTier } from "@/generated/prisma/enums";
import { estimateShippingRate } from "@/marketplace/shipping-estimator";
import { BadRequestException, Body, Controller, Delete, Get, Header, Param, Patch, Post, Query } from "@nestjs/common";
import { AllowAnonymous, Roles } from "@thallesp/nestjs-better-auth";

@Controller("kits")
export class KitsController {
    constructor(private readonly kitsService: KitsService) {}

    @Get()
    @AllowAnonymous()
    list(@Query("holidayId") holidayId?: string) {
        return this.kitsService.list(holidayId);
    }

    @Get("shipping-rate")
    @AllowAnonymous()
    @Header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120")
    estimateShipping(@Query("zip") zip?: string, @Query("tier") tier?: KitTier) {
        if (tier !== undefined && !Object.values(KitTier).includes(tier)) {
            throw new BadRequestException("Invalid kit tier");
        }
        return estimateShippingRate({ zip, tier, originZip: "94107" });
    }

    @Get("admin")
    @Roles(["developer", "admin", "superadmin"])
    listAll(@Query("holidayId") holidayId?: string) {
        return this.kitsService.listAll(holidayId);
    }

    @Get(":id")
    @Roles(["developer", "admin", "superadmin"])
    get(@Param("id") id: string) {
        return this.kitsService.getById(id);
    }

    @Post()
    @Roles(["developer", "admin", "superadmin"])
    create(@Body() dto: CreateKitDto) {
        return this.kitsService.create(dto);
    }

    @Patch(":id")
    @Roles(["developer", "admin", "superadmin"])
    update(@Param("id") id: string, @Body() dto: UpdateKitDto) {
        return this.kitsService.update(id, dto);
    }

    @Delete(":id")
    @Roles(["developer", "admin", "superadmin"])
    remove(@Param("id") id: string) {
        return this.kitsService.remove(id);
    }

    @Post(":id/items")
    @Roles(["developer", "admin", "superadmin"])
    addItem(@Param("id") id: string, @Body() dto: AddKitItemDto) {
        return this.kitsService.addItem(id, dto);
    }

    @Delete(":id/items/:kitItemId")
    @Roles(["developer", "admin", "superadmin"])
    removeItem(@Param("id") id: string, @Param("kitItemId") kitItemId: string) {
        return this.kitsService.removeItem(id, kitItemId);
    }

    @Post(":id/preview-items")
    @Roles(["developer", "admin", "superadmin"])
    addPreviewItem(@Param("id") id: string, @Body() dto: AddKitPreviewItemDto) {
        return this.kitsService.addPreviewItem(id, dto);
    }

    @Delete(":id/preview-items/:previewItemId")
    @Roles(["developer", "admin", "superadmin"])
    removePreviewItem(@Param("id") id: string, @Param("previewItemId") previewItemId: string) {
        return this.kitsService.removePreviewItem(id, previewItemId);
    }

    @Patch(":id/preview-items/reorder")
    @Roles(["developer", "admin", "superadmin"])
    reorderPreviewItems(@Param("id") id: string, @Body() dto: ReorderKitPreviewItemsDto) {
        return this.kitsService.reorderPreviewItems(id, dto);
    }
}
