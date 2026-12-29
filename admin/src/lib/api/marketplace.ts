import { request, toQuery } from "./base";
import type { KitTier } from "./kit";

export type SellerStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type SellerType = "INDIVIDUAL" | "BUSINESS";
export type ModerationStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";
export type FulfillmentMethod = "SHIPPING" | "PICKUP" | "LOCAL_DELIVERY";
export type PayoutStatus = "NOT_APPLICABLE" | "HELD" | "SCHEDULED" | "RELEASED" | "REVERSED" | "FAILED";
export type MarketplaceScope = "LOCAL" | "NATIONWIDE";

export type ApiSellerKit = {
    id: string;
    sku?: string;
    holidayId: string;
    holiday?: { id: string; name: string; slug?: string };
    tier: KitTier;
    sellerId: string;
    seller?: {
        id: string;
        displayName: string;
        slug: string;
        city: string;
        state?: string;
        type: SellerType;
        status?: SellerStatus;
    };
    title: string | null;
    description?: string | null;
    includedItems: string[];
    images: string[];
    price30Day: number | string;
    price60Day: number | string;
    deposit: number | string;
    sellerStock: number;
    moderationStatus: ModerationStatus;
    rejectionReason?: string | null;
    offersShipping: boolean;
    offersPickup: boolean;
    offersLocalDelivery: boolean;
    shippingFee?: number | string | null;
    localDeliveryFee?: number | string | null;
    localDeliveryRadiusMiles?: number | null;
    createdAt: string;
    updatedAt: string;
};

export type ApiSellerStats = {
    totalKits?: number;
    approvedKits?: number;
    pendingKits?: number;
    totalOrders?: number;
    completedOrders?: number;
    totalRevenue?: number;
    totalPayouts?: number;
};

export type ApiSeller = {
    id: string;
    userId: string;
    user?: { id: string; name?: string | null; email?: string | null; role?: string };
    type: SellerType;
    displayName: string;
    slug: string;
    businessName?: string | null;
    bio?: string | null;
    logo?: string | null;
    phone: string;
    postalCode: string;
    city: string;
    state: string;
    status: SellerStatus;
    rejectionReason?: string | null;
    commissionOverride?: number | string | null;
    stripeAccountId?: string | null;
    payoutsEnabled: boolean;
    completedOrders: number;
    createdAt: string;
    updatedAt: string;
    kits?: ApiSellerKit[];
    stats?: ApiSellerStats;
    _count?: { kits?: number; orders?: number };
};

export type UpdateSellerPayload = {
    status?: SellerStatus;
    rejectionReason?: string | null;
    commissionOverride?: number | null;
};

export type ReviewListingPayload = {
    moderationStatus?: "APPROVED" | "REJECTED";
    rejectionReason?: string | null;
    offersLocalDelivery?: boolean;
    localDeliveryFee?: number | null;
    localDeliveryRadiusMiles?: number | null;
};

export type ApiPricingBand = {
    id: string;
    tier: KitTier;
    min30: number | string;
    max30: number | string;
    min60: number | string;
    max60: number | string;
    minDeposit: number | string;
    maxDeposit: number | string;
    maxLocalDeliveryFee: number | string;
};

export type PricingBandInput = {
    tier: KitTier;
    min30: number;
    max30: number;
    min60: number;
    max60: number;
    minDeposit: number;
    maxDeposit: number;
    maxLocalDeliveryFee: number;
};

export type ApiMarketplaceRegion = {
    id: string;
    name: string;
    zipPrefixes: string[];
    isActive: boolean;
    sortOrder: number;
};

export type CreateRegionPayload = {
    name: string;
    zipPrefixes: string[];
    isActive?: boolean;
    sortOrder?: number;
};

export type UpdateRegionPayload = Partial<CreateRegionPayload>;

export type ApiMarketplacePayout = {
    id: string;
    orderNumber?: string;
    status?: string;
    sellerId: string;
    seller?: {
        id: string;
        displayName: string;
        slug?: string;
        stripeAccountId?: string | null;
        payoutsEnabled?: boolean;
        completedOrders?: number;
    };
    kit?: { id: string; title?: string | null; tier?: KitTier };
    customer?: { id: string; name?: string | null; email?: string | null };
    fulfillmentMethod?: FulfillmentMethod;
    rentalAmount?: number | string;
    totalAmount?: number | string;
    buyerFee?: number | string | null;
    platformCommission?: number | string | null;
    sellerPayout: number | string;
    payoutStatus: PayoutStatus;
    payoutReleaseAt?: string | null;
    stripeTransferId?: string | null;
    createdAt: string;
    deliveredAt?: string | null;
};

function unwrapList<T>(res: T[] | { items: T[] }): T[] {
    return Array.isArray(res) ? res : res.items;
}

export const marketplaceApi = {
    // Sellers
    listSellers: async (status?: SellerStatus | "ALL"): Promise<ApiSeller[]> => {
        const res = await request<ApiSeller[] | { items: ApiSeller[] }>(
            `/admin/marketplace/sellers${toQuery({ status: status && status !== "ALL" ? status : undefined })}`,
        );
        return unwrapList(res);
    },
    getSeller: (id: string) => request<ApiSeller>(`/admin/marketplace/sellers/${id}`),
    updateSeller: (id: string, payload: UpdateSellerPayload) =>
        request<ApiSeller>(`/admin/marketplace/sellers/${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        }),

    // Listings
    listListings: async (status?: ModerationStatus | "ALL"): Promise<ApiSellerKit[]> => {
        const res = await request<ApiSellerKit[] | { items: ApiSellerKit[] }>(
            `/admin/marketplace/listings${toQuery({ status: status && status !== "ALL" ? status : undefined })}`,
        );
        return unwrapList(res);
    },
    reviewListing: (id: string, payload: ReviewListingPayload) =>
        request<ApiSellerKit>(`/admin/marketplace/listings/${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        }),

    // Pricing Bands
    getPricingBands: async (): Promise<ApiPricingBand[]> => {
        const res = await request<ApiPricingBand[] | { items: ApiPricingBand[] }>("/admin/marketplace/pricing-bands");
        return unwrapList(res);
    },
    updatePricingBands: (bands: PricingBandInput[]) =>
        request<ApiPricingBand[]>("/admin/marketplace/pricing-bands", {
            method: "PUT",
            body: JSON.stringify({ bands }),
        }),

    // Regions
    listRegions: async (): Promise<ApiMarketplaceRegion[]> => {
        const res = await request<ApiMarketplaceRegion[] | { items: ApiMarketplaceRegion[] }>("/admin/marketplace/regions");
        return unwrapList(res);
    },
    createRegion: (payload: CreateRegionPayload) =>
        request<ApiMarketplaceRegion>("/admin/marketplace/regions", {
            method: "POST",
            body: JSON.stringify(payload),
        }),
    updateRegion: (id: string, payload: UpdateRegionPayload) =>
        request<ApiMarketplaceRegion>(`/admin/marketplace/regions/${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        }),
    deleteRegion: (id: string) =>
        request<void>(`/admin/marketplace/regions/${id}`, {
            method: "DELETE",
        }),

    // Payouts
    listPayouts: async (status?: PayoutStatus | "ALL"): Promise<ApiMarketplacePayout[]> => {
        const res = await request<ApiMarketplacePayout[] | { items: ApiMarketplacePayout[] }>(
            `/admin/marketplace/payouts${toQuery({ status: status && status !== "ALL" ? status : undefined })}`,
        );
        return unwrapList(res);
    },
    releasePayout: (orderId: string) =>
        request<ApiMarketplacePayout>(`/admin/marketplace/payouts/${orderId}/release`, {
            method: "POST",
        }),
};
