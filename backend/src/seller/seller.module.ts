import { MarketplaceModule } from "@/marketplace/marketplace.module";
import { SellerController } from "@/seller/seller.controller";
import { SellerService } from "@/seller/seller.service";
import { UploadModule } from "@/upload/upload.module";
import { BadRequestException, Module } from "@nestjs/common";
import { MulterModule } from "@nestjs/platform-express";
import { mkdirSync } from "fs";
import { diskStorage } from "multer";
import { extname, join } from "path";

const marketplaceUploadDir = join(process.cwd(), "uploads", "marketplace");

@Module({
    imports: [
        MarketplaceModule,
        UploadModule,
        MulterModule.register({
            storage: diskStorage({
                destination: (_req, _file, cb) => {
                    mkdirSync(marketplaceUploadDir, { recursive: true });
                    cb(null, marketplaceUploadDir);
                },
                filename: (_req, file, cb) => {
                    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
                    cb(null, `${unique}${extname(file.originalname)}`);
                },
            }),
            limits: { fileSize: 5 * 1024 * 1024 },
            fileFilter: (_req, file, cb) => {
                if (/^image\/(png|jpe?g|webp)$/.test(file.mimetype)) {
                    cb(null, true);
                } else {
                    cb(new BadRequestException("Only PNG, JPG, or WEBP images are allowed"), false);
                }
            },
        }),
    ],
    controllers: [SellerController],
    providers: [SellerService],
    exports: [SellerService],
})
export class SellerModule {}
