import { KitTier } from "@/generated/prisma/enums";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsEnum, IsNumber, Min, ValidateNested } from "class-validator";

export class PricingBandItemDto {
    @IsEnum(KitTier)
    tier: KitTier;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    min30: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    max30: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    min60: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    max60: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    minDeposit: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    maxDeposit: number;

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    maxLocalDeliveryFee: number;
}

export class UpdatePricingBandsDto {
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => PricingBandItemDto)
    bands: PricingBandItemDto[];
}
