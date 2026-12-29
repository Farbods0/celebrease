import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min } from "class-validator";

export class ModerateListingDto {
    @IsIn(["APPROVED", "REJECTED"])
    @IsOptional()
    moderationStatus?: "APPROVED" | "REJECTED";

    @IsString()
    @IsOptional()
    rejectionReason?: string | null;

    @IsBoolean()
    @IsOptional()
    offersLocalDelivery?: boolean;

    @IsNumber()
    @Min(0)
    @IsOptional()
    localDeliveryFee?: number | null;

    @IsInt()
    @Min(1)
    @Max(100)
    @IsOptional()
    localDeliveryRadiusMiles?: number | null;
}
