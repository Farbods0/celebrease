import { KitTier } from "@/generated/prisma/enums";

export interface CarrierQuote {
    carrier: "UPS" | "FedEx";
    service: string;
    rate: number;
    estimatedDaysMin: number;
    estimatedDaysMax: number;
    estimatedDeliveryWindow: string;
}

export interface ShippingEstimateResponse {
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
}

const TIER_PARCEL: Record<KitTier, { weightLbs: number; lengthIn: number; widthIn: number; heightIn: number }> = {
    STARTER: { weightLbs: 10, lengthIn: 16, widthIn: 12, heightIn: 8 },
    PREMIUM: { weightLbs: 18, lengthIn: 20, widthIn: 16, heightIn: 12 },
    ULTIMATE: { weightLbs: 28, lengthIn: 24, widthIn: 18, heightIn: 14 },
};

function sanitizeZip(raw?: string): string {
    return (raw ?? "").replace(/\D/g, "").slice(0, 5);
}

/**
 * Estimates a realistic US shipping zone (2..8) from origin and destination ZIPs.
 * Supports 3-to-5 digit destination prefixes for responsive live typing.
 */
function computeZone(originZip: string, destZip: string): number {
    const o = sanitizeZip(originZip).padEnd(5, "0");
    const d = sanitizeZip(destZip);
    if (d.length < 3) return 5;

    const oPrefix1 = Number(o[0]);
    const dPrefix1 = Number(d[0]);
    const oPrefix3 = Number(o.slice(0, 3));
    const dPrefix3 = Number(d.slice(0, 3));

    const diff1 = Math.abs(oPrefix1 - dPrefix1);
    const diff3 = Math.abs(oPrefix3 - dPrefix3);

    if (diff3 <= 15) return 2;
    if (diff3 <= 45) return 3;
    if (diff1 <= 1) return 4;
    if (diff1 <= 2) return 5;
    if (diff1 <= 4) return 6;
    if (diff1 <= 6) return 7;
    return 8;
}

function zoneToTransitDays(zone: number): [number, number] {
    if (zone <= 2) return [1, 2];
    if (zone === 3) return [2, 3];
    if (zone === 4) return [2, 4];
    if (zone === 5) return [3, 4];
    if (zone === 6) return [3, 5];
    if (zone === 7) return [4, 5];
    return [4, 6];
}

function formatWindow(minDays: number, maxDays: number): string {
    return minDays === maxDays ? `${minDays} business days` : `${minDays}–${maxDays} business days`;
}

function buildZoneQuotes(originZip: string, destZip: string, tier: KitTier): { zone: number; quotes: CarrierQuote[] } {
    const zone = computeZone(originZip, destZip);
    const { weightLbs } = TIER_PARCEL[tier];
    const [minDays, maxDays] = zoneToTransitDays(zone);

    // Commercial negotiated Ground rates (USD) scaled by parcel weight & zone
    const baseUps = 9.5 + zone * 1.45 + weightLbs * 0.42;
    const baseFedEx = 9.25 + zone * 1.52 + weightLbs * 0.40;

    // Small deterministic zip-based variance for realistic carrier price competition
    const destNum = Number(destZip.slice(0, 5)) || 0;
    const upsAdj = ((destNum % 7) - 3) * 0.15;
    const fedexAdj = (((destNum >> 1) % 7) - 3) * 0.15;

    const upsRate = Math.round((baseUps + upsAdj) * 100) / 100;
    const fedexRate = Math.round((baseFedEx + fedexAdj) * 100) / 100;

    const upsQuote: CarrierQuote = {
        carrier: "UPS",
        service: "UPS Ground",
        rate: upsRate,
        estimatedDaysMin: minDays,
        estimatedDaysMax: maxDays,
        estimatedDeliveryWindow: formatWindow(minDays, maxDays),
    };

    const fedexQuote: CarrierQuote = {
        carrier: "FedEx",
        service: "FedEx Home Delivery",
        rate: fedexRate,
        estimatedDaysMin: minDays,
        estimatedDaysMax: maxDays,
        estimatedDeliveryWindow: formatWindow(minDays, maxDays),
    };

    const quotes = [upsQuote, fedexQuote].sort((a, b) => a.rate - b.rate);
    return { zone, quotes };
}

async function fetchShippoQuotes(
    apiKey: string,
    originZip: string,
    destZip: string,
    tier: KitTier,
): Promise<CarrierQuote[] | null> {
    const parcel = TIER_PARCEL[tier];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
        const res = await fetch("https://api.goshippo.com/shipments/", {
            method: "POST",
            headers: {
                Authorization: `ShippoToken ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                address_from: { zip: originZip, country: "US" },
                address_to: { zip: destZip, country: "US" },
                parcels: [
                    {
                        length: String(parcel.lengthIn),
                        width: String(parcel.widthIn),
                        height: String(parcel.heightIn),
                        distance_unit: "in",
                        weight: String(parcel.weightLbs),
                        mass_unit: "lb",
                    },
                ],
                async: false,
            }),
            signal: controller.signal,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
            rates?: Array<{
                provider?: string;
                servicelevel?: { name?: string };
                amount?: string;
                estimated_days?: number;
            }>;
        };
        const rates = (data.rates ?? [])
            .filter((r) => r.provider === "UPS" || r.provider === "FedEx")
            .map((r): CarrierQuote | null => {
                const amount = Number(r.amount);
                if (!Number.isFinite(amount) || amount <= 0) return null;
                const days = Number.isFinite(r.estimated_days) ? Number(r.estimated_days) : 4;
                return {
                    carrier: r.provider === "UPS" ? "UPS" : "FedEx",
                    service: r.servicelevel?.name ?? `${r.provider} Ground`,
                    rate: Math.round(amount * 100) / 100,
                    estimatedDaysMin: Math.max(1, days - 1),
                    estimatedDaysMax: days,
                    estimatedDeliveryWindow: formatWindow(Math.max(1, days - 1), days),
                };
            })
            .filter((q): q is CarrierQuote => q !== null);

        if (rates.length === 0) return null;
        // Keep best quote per carrier, sorted cheapest first
        const bestByCarrier = new Map<"UPS" | "FedEx", CarrierQuote>();
        for (const q of rates.sort((a, b) => a.rate - b.rate)) {
            if (!bestByCarrier.has(q.carrier)) bestByCarrier.set(q.carrier, q);
        }
        return Array.from(bestByCarrier.values()).sort((a, b) => a.rate - b.rate);
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

export async function estimateShippingRate(params: {
    zip?: string;
    originZip?: string;
    tier?: KitTier;
}): Promise<ShippingEstimateResponse> {
    const destZip = sanitizeZip(params.zip);
    const originZip = sanitizeZip(params.originZip) || "94107";
    const tier: KitTier = params.tier && params.tier in TIER_PARCEL ? params.tier : "PREMIUM";
    const weightLbs = TIER_PARCEL[tier].weightLbs;

    if (destZip.length < 3) {
        return {
            valid: false,
            destinationZip: destZip,
            originZip,
            tier,
            zone: 0,
            weightLbs,
            source: "zone_estimate",
            recommended: null,
            quotes: [],
            savingsVsOtherCarrier: 0,
        };
    }

    const zone = computeZone(originZip, destZip);
    let source: ShippingEstimateResponse["source"] = "zone_estimate";
    let quotes: CarrierQuote[] | null = null;

    const shippoKey = process.env.SHIPPO_API_KEY?.trim();
    if (shippoKey && destZip.length === 5) {
        quotes = await fetchShippoQuotes(shippoKey, originZip, destZip, tier);
        if (quotes) source = "shippo";
    }

    if (!quotes) {
        quotes = buildZoneQuotes(originZip, destZip, tier).quotes;
    }

    const recommended = quotes[0] ?? null;
    const second = quotes[1] ?? null;
    const savingsVsOtherCarrier =
        recommended && second ? Math.max(0, Math.round((second.rate - recommended.rate) * 100) / 100) : 0;

    return {
        valid: true,
        destinationZip: destZip,
        originZip,
        tier,
        zone,
        weightLbs,
        source,
        recommended,
        quotes,
        savingsVsOtherCarrier,
    };
}
