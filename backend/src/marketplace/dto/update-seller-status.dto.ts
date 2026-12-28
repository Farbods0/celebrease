import { SellerStatus } from "@/generated/prisma/enums";
import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from "class-validator";

export class UpdateSellerStatusDto {
    @IsEnum(SellerStatus)
    @IsOptional()
    status?: SellerStatus;

    @IsString()
    @IsOptional()
    rejectionReason?: string;

    @IsNumber({ maxDecimalPlaces: 4 })
    @Min(0)
    @Max(1)
    @IsOptional()
    commissionOverride?: number | null;
}
