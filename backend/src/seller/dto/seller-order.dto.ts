import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class ShipSellerOrderDto {
    @IsString()
    @IsNotEmpty()
    trackingNumber: string;

    @IsString()
    @IsOptional()
    trackingUrl?: string;
}

export class InspectSellerOrderDto {
    @IsIn(["GOOD", "DAMAGED", "MISSING"])
    condition: "GOOD" | "DAMAGED" | "MISSING";

    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    depositForfeitAmount: number;

    @IsString()
    @IsOptional()
    notes?: string;
}
