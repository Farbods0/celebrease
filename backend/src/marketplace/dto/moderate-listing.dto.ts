import { IsIn, IsOptional, IsString } from "class-validator";

export class ModerateListingDto {
    @IsIn(["APPROVED", "REJECTED"])
    moderationStatus: "APPROVED" | "REJECTED";

    @IsString()
    @IsOptional()
    rejectionReason?: string;
}
