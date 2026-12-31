"use client";

export const GA_MEASUREMENT_ID =
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-7SD5M6FJC8";

const IS_STAGING = process.env.NEXT_PUBLIC_ENV === "staging";

export type AnalyticsItem = {
    item_id: string;
    item_name: string;
    item_category?: string;
    item_category2?: string;
    item_variant?: string;
    item_brand?: string;
    price?: number;
    quantity?: number;
};

type GtagFn = (
    command: "config" | "event" | "set" | "js",
    targetOrName: string | Date | Record<string, unknown>,
    params?: Record<string, unknown>,
) => void;

function getGtag(): GtagFn | null {
    if (typeof window === "undefined" || IS_STAGING) return null;
    const w = window as unknown as {
        dataLayer?: unknown[];
        gtag?: GtagFn;
    };
    if (typeof w.gtag === "function") return w.gtag;
    // Queue events in dataLayer before gtag.js finishes loading (afterInteractive)
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments);
    };
    return w.gtag;
}

function sendEvent(name: string, params?: Record<string, unknown>): void {
    const gtag = getGtag();
    if (!gtag) return;
    gtag("event", name, params);
}

/**
 * Links subsequent GA4 events to an authenticated internal user ID (non-PII)
 * so user journeys can be stitched across devices and sessions.
 */
export function setAnalyticsUser(userId: string | null): void {
    const gtag = getGtag();
    if (!gtag) return;
    gtag("set", { user_id: userId ?? undefined });
}

/** Tracks when a customer views a holiday kit or marketplace listing. */
export function trackViewItem(params: {
    item: AnalyticsItem;
    value: number;
    extra?: Record<string, unknown>;
}): void {
    sendEvent("view_item", {
        currency: "USD",
        value: params.value,
        items: [{ quantity: 1, ...params.item }],
        ...params.extra,
    });
}

/** Tracks when a customer adds a kit (or assigns a subscription slot) to their bag. */
export function trackAddToCart(params: {
    item: AnalyticsItem;
    value: number;
    extra?: Record<string, unknown>;
}): void {
    sendEvent("add_to_cart", {
        currency: "USD",
        value: params.value,
        items: [{ quantity: 1, ...params.item }],
        ...params.extra,
    });
}

/** Tracks when a customer removes a kit from their cart. */
export function trackRemoveFromCart(params: {
    item: AnalyticsItem;
    value: number;
}): void {
    sendEvent("remove_from_cart", {
        currency: "USD",
        value: params.value,
        items: [{ quantity: 1, ...params.item }],
    });
}

/** Tracks when a customer views a non-empty cart. */
export function trackViewCart(params: {
    items: AnalyticsItem[];
    value: number;
}): void {
    sendEvent("view_cart", {
        currency: "USD",
        value: params.value,
        items: params.items,
    });
}

/** Tracks when a customer starts order or subscription checkout. */
export function trackBeginCheckout(params: {
    items: AnalyticsItem[];
    value: number;
    extra?: Record<string, unknown>;
}): void {
    sendEvent("begin_checkout", {
        currency: "USD",
        value: params.value,
        items: params.items,
        ...params.extra,
    });
}

/**
 * Tracks a completed purchase, deduplicated in localStorage by transactionId
 * so page refreshes on confirmation screens never double-count revenue.
 */
export function trackPurchase(params: {
    transactionId: string;
    value: number;
    tax?: number;
    shipping?: number;
    items: AnalyticsItem[];
}): void {
    if (typeof window === "undefined" || !params.transactionId) return;
    const dedupKey = `cb_ga_tx_${params.transactionId}`;
    try {
        if (window.localStorage.getItem(dedupKey)) return;
        window.localStorage.setItem(dedupKey, "1");
    } catch {
        // Ignore storage errors in restricted browsing modes
    }

    sendEvent("purchase", {
        transaction_id: params.transactionId,
        currency: "USD",
        value: params.value,
        ...(params.tax !== undefined ? { tax: params.tax } : {}),
        ...(params.shipping !== undefined ? { shipping: params.shipping } : {}),
        items: params.items,
    });
}

/** Tracks a successful user sign-in. */
export function trackLogin(method = "email"): void {
    sendEvent("login", { method });
}

/** Tracks a successful new account registration. */
export function trackSignUp(method = "email"): void {
    sendEvent("sign_up", { method });
}

/** Tracks a newsletter / lead capture signup. */
export function trackNewsletterSignup(): void {
    sendEvent("generate_lead", { lead_type: "newsletter" });
}

/** Tracks adding a holiday kit to the customer's wishlist. */
export function trackWishlistAdd(params: {
    holidayId: string;
    holidayName: string;
    category?: string;
}): void {
    sendEvent("add_to_wishlist", {
        items: [
            {
                item_id: params.holidayId,
                item_name: params.holidayName,
                item_category: params.category,
                quantity: 1,
            },
        ],
    });
}
