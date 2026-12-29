import { apiPrefix, apiURL, readError } from "./base";
import { HolidayCategory, KitTier } from "@/lib/api/holiday";
import { FulfillmentMethod } from "@/lib/api/marketplace";

export type Duration = "THIRTY_DAY" | "SIXTY_DAY";

export type ApiCartItem = {
    qty: number;
    item: { id: string; sku: string; name: string; image: string; category: string | null };
};

export type ApiCartAddOn = {
    qty: number;
    price: string;
    deposit: string;
    addOn: { id: string; sku: string | null; name: string; image: string };
};

export type ApiCart = {
    id: string;
    duration: Duration;
    startDate: string;
    endDate: string;
    rentalFee: string;
    extendedFee: string;
    kitDeposit: string;
    addOnsFee: string;
    addOnDeposit: string;
    buyerFee?: string | number | null;
    shippingFee?: string | number | null;
    fulfillmentMethod?: FulfillmentMethod | null;
    total: string;
    createdAt: string;
    updatedAt: string;
    kit: {
        id: string;
        sku: string;
        tier: KitTier;
        sellerId?: string | null;
        title?: string | null;
        images?: string[];
        seller?: {
            id?: string;
            displayName: string;
            slug: string;
            city: string;
        } | null;
    };
    holiday: { id: string; name: string; image: string; category: HolidayCategory };
    items: ApiCartItem[];
    addOns: ApiCartAddOn[];
};

export type AddToCartPayload = {
    holidayId: string;
    kitId: string;
    duration: Duration;
    startDate: string;
    endDate: string;
    addOns?: { addOnId: string; qty?: number }[];
    fulfillmentMethod?: FulfillmentMethod;
    destinationZip?: string;
};



export async function getMyCarts(): Promise<{ items: ApiCart[] }> {
    const res = await fetch(apiURL(`${apiPrefix}/cart`));
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to get carts"));
    }
    return res.json();
}

export async function addToCart(payload: AddToCartPayload): Promise<ApiCart> {
    const res = await fetch(apiURL(`${apiPrefix}/cart`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to add to cart"));
    }
    return res.json();
}

export async function removeFromCart(cartId: string): Promise<{ ok: true }> {
    const res = await fetch(apiURL(`${apiPrefix}/cart/${cartId}`), {
        method: "DELETE",
    });
    if (!res.ok) {
        throw new Error(await readError(res, "Failed to remove cart item"));
    }
    return res.json();
}
