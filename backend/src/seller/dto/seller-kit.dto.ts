import { KitTier } from "@/generated/prisma/enums";
import { IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class CreateSellerKitDto {
    @IsString()
    @IsNotEmpty()
    holidayId: string;

    @IsEnum(KitTier)
    tier: KitTier;

    @IsString()
    @IsNotEmpty()
    title: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    includedItems?: string[];

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    images?: string[];

    @IsInt()
    @Min(0)
    @IsOptional()
    sellerStock?: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    price30Day: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    price60Day: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    deposit: number;

    @IsBoolean()
    @IsOptional()
    offersShipping?: boolean;

    @IsBoolean()
    @IsOptional()
    offersPickup?: boolean;

    @IsBoolean()
    @IsOptional()
    offersLocalDelivery?: boolean;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    shippingFee?: number | null;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    localDeliveryFee?: number | null;

    @IsInt()
    @Min(1)
    @IsOptional()
    localDeliveryRadiusMiles?: number | null;
}

export class UpdateSellerKitDto {
    @IsString()
    @IsOptional()
    holidayId?: string;

    @IsEnum(KitTier)
    @IsOptional()
    tier?: KitTier;

    @IsString()
    @IsOptional()
    title?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    includedItems?: string[];

    @IsArray()
    @IsString({ each: true })
    @IsOptional()
    images?: string[];

    @IsInt()
    @Min(0)
    @IsOptional()
    sellerStock?: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    price30Day?: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    price60Day?: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    deposit?: number;

    @IsBoolean()
    @IsOptional()
    offersShipping?: boolean;

    @IsBoolean()
    @IsOptional()
    offersPickup?: boolean;

    @IsBoolean()
    @IsOptional()
    offersLocalDelivery?: boolean;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    shippingFee?: number | null;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @IsOptional()
    localDeliveryFee?: number | null;

    @IsInt()
    @Min(1)
    @IsOptional()
    localDeliveryRadiusMiles?: number | null;
}
