-- CreateEnum
CREATE TYPE "SellerStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "SellerType" AS ENUM ('INDIVIDUAL', 'BUSINESS');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FulfillmentMethod" AS ENUM ('SHIPPING', 'PICKUP', 'LOCAL_DELIVERY');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('NOT_APPLICABLE', 'HELD', 'SCHEDULED', 'RELEASED', 'REVERSED', 'FAILED');

-- CreateEnum
CREATE TYPE "MarketplaceScope" AS ENUM ('LOCAL', 'NATIONWIDE');

-- CreateTable
CREATE TABLE "seller" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "SellerType" NOT NULL,
    "displayName" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "businessName" TEXT,
    "bio" TEXT,
    "logo" TEXT,
    "phone" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "status" "SellerStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "commissionOverride" DECIMAL(5,4),
    "stripeAccountId" TEXT,
    "payoutsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "completedOrders" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seller_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketplace_region" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zipPrefixes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_band" (
    "id" TEXT NOT NULL,
    "tier" "KitTier" NOT NULL,
    "min30" DECIMAL(10,2) NOT NULL,
    "max30" DECIMAL(10,2) NOT NULL,
    "min60" DECIMAL(10,2) NOT NULL,
    "max60" DECIMAL(10,2) NOT NULL,
    "minDeposit" DECIMAL(10,2) NOT NULL,
    "maxDeposit" DECIMAL(10,2) NOT NULL,
    "maxLocalDeliveryFee" DECIMAL(10,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_band_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "seller_userId_key" ON "seller"("userId");
CREATE UNIQUE INDEX "seller_slug_key" ON "seller"("slug");
CREATE UNIQUE INDEX "seller_stripeAccountId_key" ON "seller"("stripeAccountId");
CREATE INDEX "seller_status_idx" ON "seller"("status");
CREATE INDEX "seller_postalCode_idx" ON "seller"("postalCode");

-- CreateIndex
CREATE UNIQUE INDEX "marketplace_region_name_key" ON "marketplace_region"("name");

-- CreateIndex
CREATE UNIQUE INDEX "pricing_band_tier_key" ON "pricing_band"("tier");

-- AddForeignKey
ALTER TABLE "seller" ADD CONSTRAINT "seller_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: Kit (drop old holidayId_tier unique, add marketplace fields, add partial unique index)
DROP INDEX IF EXISTS "kit_holidayId_tier_key";

ALTER TABLE "kit" ADD COLUMN "sellerId" TEXT,
ADD COLUMN "title" TEXT,
ADD COLUMN "description" TEXT,
ADD COLUMN "includedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "sellerStock" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "offersShipping" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "offersPickup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "offersLocalDelivery" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "shippingFee" DECIMAL(10,2),
ADD COLUMN "localDeliveryFee" DECIMAL(10,2),
ADD COLUMN "localDeliveryRadiusMiles" INTEGER;

CREATE INDEX "kit_sellerId_idx" ON "kit"("sellerId");
CREATE INDEX "kit_moderationStatus_idx" ON "kit"("moderationStatus");
CREATE UNIQUE INDEX "kit_holidayId_tier_first_party_key" ON "kit"("holidayId", "tier") WHERE "sellerId" IS NULL;

ALTER TABLE "kit" ADD CONSTRAINT "kit_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "seller"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: Cart
ALTER TABLE "cart" ADD COLUMN "fulfillmentMethod" "FulfillmentMethod" NOT NULL DEFAULT 'SHIPPING',
ADD COLUMN "buyerFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "shippingFee" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable: Order
ALTER TABLE "order" ADD COLUMN "sellerId" TEXT,
ADD COLUMN "fulfillmentMethod" "FulfillmentMethod" NOT NULL DEFAULT 'SHIPPING',
ADD COLUMN "buyerFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "platformCommission" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "sellerPayout" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "payoutStatus" "PayoutStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
ADD COLUMN "payoutReleaseAt" TIMESTAMP(3),
ADD COLUMN "stripeTransferId" TEXT;

CREATE INDEX "order_sellerId_idx" ON "order"("sellerId");
CREATE INDEX "order_payoutStatus_payoutReleaseAt_idx" ON "order"("payoutStatus", "payoutReleaseAt");

ALTER TABLE "order" ADD CONSTRAINT "order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable: SiteSettings
ALTER TABLE "site_settings" ADD COLUMN "marketplaceEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "marketplaceScope" "MarketplaceScope" NOT NULL DEFAULT 'LOCAL',
ADD COLUMN "sellerCommissionPct" DOUBLE PRECISION NOT NULL DEFAULT 0.10,
ADD COLUMN "buyerFeePct" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
ADD COLUMN "buyerFeeMin" DOUBLE PRECISION NOT NULL DEFAULT 2.99,
ADD COLUMN "maxShippingFee" DOUBLE PRECISION NOT NULL DEFAULT 35,
ADD COLUMN "newSellerHoldOrders" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN "payoutDelayDays" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN "sellerApplicationsOpen" BOOLEAN NOT NULL DEFAULT true;

-- Seed PricingBand
INSERT INTO "pricing_band" ("id", "tier", "min30", "max30", "min60", "max60", "minDeposit", "maxDeposit", "maxLocalDeliveryFee", "updatedAt")
VALUES
    ('band_starter', 'STARTER', 59.00, 119.00, 89.00, 179.00, 30.00, 50.00, 25.00, CURRENT_TIMESTAMP),
    ('band_premium', 'PREMIUM', 89.00, 239.00, 129.00, 349.00, 45.00, 100.00, 35.00, CURRENT_TIMESTAMP),
    ('band_ultimate', 'ULTIMATE', 149.00, 349.00, 219.00, 499.00, 60.00, 150.00, 50.00, CURRENT_TIMESTAMP)
ON CONFLICT ("tier") DO NOTHING;

-- Seed MarketplaceRegion
INSERT INTO "marketplace_region" ("id", "name", "zipPrefixes", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES
    ('region_sf_bay_area', 'SF Bay Area', ARRAY['940','941','943','944','945','946','947','948','949','950','951','954'], true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('region_orange_county', 'Orange County', ARRAY['926','927','928'], true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;
