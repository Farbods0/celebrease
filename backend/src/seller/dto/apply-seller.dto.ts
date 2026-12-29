import { SellerType } from "@/generated/prisma/enums";
import { IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class ApplySellerDto {
    @IsEnum(SellerType)
    type: SellerType;

    @IsString()
    @IsNotEmpty()
    displayName: string;

    @IsString()
    @IsOptional()
    businessName?: string;

    @IsString()
    @IsOptional()
    bio?: string;

    @IsString()
    @IsNotEmpty()
    phone: string;

    @IsString()
    @IsNotEmpty()
    postalCode: string;

    @IsString()
    @IsNotEmpty()
    city: string;

    @IsString()
    @IsNotEmpty()
    state: string;
}
