import { apiPrefix, apiURL, readError } from "./base";
import { HolidayCategory, KitTier } from "./holiday";

export type MarketplaceScope = "LOCAL" | "NATIONWIDE";
export type SellerType = "INDIVIDUAL" | "BUSINESS";
export type SellerStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type ModerationStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";
export type FulfillmentMethod = "SHIPPING" | "PICKUP" | "LOCAL_DELIVERY";
export type PayoutStatus = "NOT_APPLICABLE" | "HELD" | "SCHEDULED" | "RELEASED" | "REVERSED" | "FAILED";
export type InspectionCondition = "GOOD" | "DAMAGED" | "MISSING";

export type PricingBand = {
    id?: string;
    tier: KitTier;
    min30: number | string;
    max30: number | string;
    min60: number | string;
    max60: number | string;
    minDeposit: number | string;
    maxDeposit: number | string;
    maxLocalDeliveryFee: number | string;
};

export type MarketplaceRegion = {
    id?: string;
    name: string;
    zipPrefixes: string[];
    isActive?: boolean;
};

export type MarketplaceConfig = {
    enabled: boolean;
    scope: MarketplaceScope;
    regions: MarketplaceRegion[];
    applicationsOpen: boolean;
    fees: {
        buyerFeePct: number;
        buyerFeeMin: number;
        sellerCommissionPct?: number;
        maxShippingFee?: number;
    };
    pricingBands: PricingBand[];
};

export type MarketplaceSellerSummary = {
    id?: string;
    displayName: string;
    slug: string;
    city: string;
    state?: string;
    type: SellerType;
    bio?: string | null;
    logo?: string | null;
};

export type MarketplaceKit = {
    id: string;
    holidayId: string;
    sellerId: string;
    tier: KitTier;
    title: string | null;
    description: string | null;
    includedItems: string[];
    images: string[];
    price30Day: string | number;
    price60Day: string | number;
    deposit: string | number;
    sellerStock: number;
    offersShipping: boolean;
    offersPickup: boolean;
    offersLocalDelivery: boolean;
    shippingFee: string | number | null;
    localDeliveryFee: string | number | null;
    localDeliveryRadiusMiles: number | null;
    bookableForZip?: boolean;
    seller: MarketplaceSellerSummary;
    holiday?: {
        id: string;
        name: string;
        image: string;
        category: HolidayCategory;
    };
};

export type MarketplaceEligibility = {
    inRegion: boolean;
    regionName: string | null;
};

export type SellerProfile = {
    id: string;
    userId: string;
    type: SellerType;
    displayName: string;
    slug: string;
    businessName: string | null;
    bio: string | null;
    logo: string | null;
    phone: string;
    postalCode: string;
    city: string;
    state: string;
    status: SellerStatus;
    rejectionReason: string | null;
    stripeAccountId: string | null;
    payoutsEnabled: boolean;
    completedOrders: number;
    createdAt: string;
    updatedAt: string;
};

export type SellerMeResponse = SellerProfile & {
    stats?: {
        totalListings?: number;
        approvedListings?: number;
        pendingOrders?: number;
        totalEarnings?: number | string;
    };
};

export type SellerApplyPayload = {
    type: SellerType;
    displayName: string;
    businessName?: string;
    bio: string;
    phone: string;
    postalCode: string;
    city: string;
    state: string;
};

export type SellerUpdatePayload = Partial<Omit<SellerApplyPayload, "type">> & {
    logo?: string;
};

export type SellerKit = {
    id: string;
    holidayId: string;
    sellerId: string;
    tier: KitTier;
    title: string | null;
    description: string | null;
    includedItems: string[];
    images: string[];
    price30Day: string | number;
    price60Day: string | number;
    deposit: string | number;
    sellerStock: number;
    moderationStatus: ModerationStatus;
    rejectionReason: string | null;
    offersShipping: boolean;
    offersPickup: boolean;
    offersLocalDelivery: boolean;
    shippingFee: string | number | null;
    localDeliveryFee: string | number | null;
    localDeliveryRadiusMiles: number | null;
    holiday?: {
        id: string;
        name: string;
        image: string;
    };
    createdAt: string;
    updatedAt: string;
};

export type UpsertSellerKitPayload = {
    holidayId: string;
    tier: KitTier;
    title: string;
    description: string;
    includedItems: string[];
    images: string[];
    price30Day: number;
    price60Day: number;
    deposit: number;
    sellerStock: number;
    offersShipping: boolean;
    offersPickup: boolean;
    offersLocalDelivery: boolean;
    shippingFee?: number | null;
    localDeliveryFee?: number | null;
    localDeliveryRadiusMiles?: number | null;
};

export type SellerOrder = {
    id: string;
    orderNumber?: string;
    status: string;
    fulfillmentMethod: FulfillmentMethod;
    startDate: string;
    endDate: string;
    rentalFee: string | number;
    deposit: string | number;
    shippingFee?: string | number | null;
    platformCommission?: string | number;
    sellerPayout: string | number;
    payoutStatus: PayoutStatus;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
    kit?: {
        id: string;
        title?: string | null;
        tier: KitTier;
    };
    holiday?: {
        id: string;
        name: string;
    };
    user?: {
        name: string;
        email?: string;
    };
    shippingAddress?: {
        name?: string;
        city?: string;
        state?: string;
        postalCode?: string;
    };
    createdAt: string;
};

export type SellerPayout = {
    id: string;
    orderId: string;
    orderNumber?: string;
    rentalFee: string | number;
    platformCommission: string | number;
    shippingFee: string | number;
    sellerPayout: string | number;
    payoutStatus: PayoutStatus;
    payoutReleaseAt: string | null;
    stripeTransferId: string | null;
    createdAt: string;
};

export type StripeStatusResponse = {
    connected?: boolean;
    payoutsEnabled: boolean;
    detailsSubmitted?: boolean;
    stripeAccountId?: string | null;
};

/* ---- Public Marketplace Endpoints ----------------------------------------- */

export async function getMarketplaceConfig(): Promise<MarketplaceConfig> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/config`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load marketplace config"));
    }
    return res.json();
}

export async function getMarketplaceKits(params?: {
    holidayId?: string;
    tier?: KitTier;
    zip?: string;
}): Promise<{ items: MarketplaceKit[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/kits`, params));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load marketplace kits"));
    }
    const data = await res.json();
    return Array.isArray(data) ? { items: data } : { items: data.items ?? [] };
}

export type CarrierQuote = {
    carrier: "UPS" | "FedEx";
    service: string;
    rate: number;
    estimatedDaysMin: number;
    estimatedDaysMax: number;
    estimatedDeliveryWindow: string;
};

export type ShippingEstimate = {
    valid: boolean;
    destinationZip: string;
    originZip: string;
    tier: KitTier;
    zone: number;
    weightLbs: number;
    source: "shippo" | "easypost" | "zone_estimate";
    recommended: CarrierQuote | null;
    quotes: CarrierQuote[];
    savingsVsOtherCarrier: number;
};

export async function getMarketplaceKitById(id: string): Promise<MarketplaceKit> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/kits/${id}`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load listing"));
    }
    const data = await res.json();
    return data.kit ?? data;
}

export async function getSellerStorefront(
    slug: string,
): Promise<{ seller: MarketplaceSellerSummary & { createdAt?: string }; kits: MarketplaceKit[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/sellers/${slug}`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load seller storefront"));
    }
    const data = await res.json();
    return {
        seller: data.seller ?? data,
        kits: data.kits ?? data.items ?? [],
    };
}

export async function getShippingRateEstimate(params: {
    zip: string;
    tier?: KitTier;
    originZip?: string;
}): Promise<ShippingEstimate> {
    const res = await fetch(apiURL(`${apiPrefix}/kits/shipping-rate`, params));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to estimate shipping rate"));
    }
    return res.json();
}

export async function getMarketplaceKitShippingRate(
    id: string,
    zip: string,
): Promise<{
    eligibility: {
        inRegion: boolean;
        regionName: string | null;
    };
    shippingEstimate: ShippingEstimate;
}> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/kits/${id}/shipping-rate`, { zip }));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to estimate kit shipping rate"));
    }
    return res.json();
}

export async function checkMarketplaceEligibility(zip: string): Promise<MarketplaceEligibility> {
    const res = await fetch(apiURL(`${apiPrefix}/marketplace/eligibility`, { zip }));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to check ZIP eligibility"));
    }
    return res.json();
}

/* ---- Seller Endpoints ----------------------------------------------------- */

export async function applyAsSeller(payload: SellerApplyPayload): Promise<SellerProfile> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/apply`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to submit seller application"));
    }
    return res.json();
}

export async function getSellerMe(): Promise<SellerMeResponse | null> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/me`));
    if (res.status === 404) {
        return null;
    }
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load seller profile"));
    }
    return res.json();
}

export async function updateSellerMe(payload: SellerUpdatePayload): Promise<SellerProfile> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/me`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to update seller profile"));
    }
    return res.json();
}

export async function startSellerStripeOnboarding(): Promise<{ url: string }> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/stripe/onboard`), {
        method: "POST",
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to start Stripe onboarding"));
    }
    return res.json();
}

export async function getSellerStripeStatus(): Promise<StripeStatusResponse> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/stripe/status`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load Stripe status"));
    }
    return res.json();
}

export async function getSellerKits(): Promise<{ items: SellerKit[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load listings"));
    }
    const data = await res.json();
    return Array.isArray(data) ? { items: data } : { items: data.items ?? [] };
}

export async function getSellerKitById(id: string): Promise<SellerKit> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits/${id}`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load listing"));
    }
    const data = await res.json();
    return data.kit ?? data;
}

export async function createSellerKit(payload: UpsertSellerKitPayload): Promise<SellerKit> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to create listing"));
    }
    return res.json();
}

export async function updateSellerKit(id: string, payload: Partial<UpsertSellerKitPayload>): Promise<SellerKit> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits/${id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to update listing"));
    }
    return res.json();
}

export async function deleteSellerKit(id: string): Promise<{ ok: boolean }> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits/${id}`), {
        method: "DELETE",
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to delete listing"));
    }
    return res.json();
}

export async function submitSellerKitForReview(id: string): Promise<SellerKit> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/kits/${id}/submit`), {
        method: "POST",
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to submit listing for review"));
    }
    return res.json();
}

export async function uploadSellerImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(apiURL(`${apiPrefix}/seller/upload`), {
        method: "POST",
        body: formData,
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Image upload failed"));
    }
    const { url } = await res.json();
    return url;
}

export async function getSellerOrders(): Promise<{ items: SellerOrder[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/orders`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load seller orders"));
    }
    const data = await res.json();
    return Array.isArray(data) ? { items: data } : { items: data.items ?? [] };
}

export async function shipSellerOrder(
    id: string,
    payload: { trackingNumber: string; trackingUrl?: string },
): Promise<SellerOrder> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/orders/${id}/ship`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to mark order shipped"));
    }
    return res.json();
}

export async function markSellerOrderDelivered(id: string): Promise<SellerOrder> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/orders/${id}/delivered`), {
        method: "PATCH",
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to mark order delivered"));
    }
    return res.json();
}

export async function inspectSellerOrderReturn(
    id: string,
    payload: { condition: InspectionCondition; depositForfeitAmount: number; notes?: string },
): Promise<SellerOrder> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/orders/${id}/inspect`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to submit return inspection"));
    }
    return res.json();
}

export async function getSellerPayouts(): Promise<{ items: SellerPayout[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/seller/payouts`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to load payouts"));
    }
    const data = await res.json();
    return Array.isArray(data) ? { items: data } : { items: data.items ?? [] };
}
