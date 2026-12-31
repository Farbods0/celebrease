"use client";

import { Spinner } from "@/components/ui/spinner";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import {
    addToCart,
    FulfillmentMethod,
    getMarketplaceKitById,
    getMarketplaceKitShippingRate,
    getMyAddress,
    KitTier,
    MarketplaceConfig,
    MarketplaceKit,
} from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { trackAddToCart, trackViewItem } from "@/lib/analytics";
import { auth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const TIER_LABEL: Record<KitTier, string> = {
    STARTER: "Starter",
    PREMIUM: "Premium",
    ULTIMATE: "Ultimate",
};

function todayIso(): string {
    return new Date().toISOString().slice(0, 10);
}

function addDaysIso(start: string, days: number): string {
    if (!start) return "";
    const d = new Date(`${start}T00:00:00`);
    if (Number.isNaN(d.getTime())) return "";
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}

function fmtMoney(n: number): string {
    return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function MarketplaceKitDetailClient({
    kitId,
    initialConfig,
    initialKit,
}: {
    kitId: string;
    initialConfig: MarketplaceConfig | null;
    initialKit: MarketplaceKit | null;
}) {
    const router = useRouter();
    const { data: session } = auth.useSession();
    const { config: clientConfig, enabled: clientEnabled } = useMarketplaceConfig();

    const config = clientConfig ?? initialConfig;
    const enabled = clientConfig ? clientEnabled : initialConfig?.enabled === true;

    const { data: kit, isLoading, isError } = useQuery({
        queryKey: ["marketplace", "kit", kitId],
        queryFn: () => getMarketplaceKitById(kitId),
        initialData: initialKit ?? undefined,
        staleTime: 30 * 1000,
        enabled: !!kitId && enabled,
    });

    useEffect(() => {
        if (!kit) return;
        const price = Number(kit.price30Day);
        trackViewItem({
            value: price,
            item: {
                item_id: kit.id,
                item_name: kit.title || `${kit.holiday?.name ?? "Holiday"} ${TIER_LABEL[kit.tier]} Kit`,
                item_category: kit.holiday?.category ?? "Marketplace",
                item_category2: kit.holiday?.name,
                item_variant: kit.tier,
                item_brand: kit.seller?.displayName || "Marketplace Seller",
                price,
            },
            extra: { source_type: "marketplace_seller" },
        });
    }, [kit?.id]);

    const { data: address } = useQuery({
        queryKey: ["address"],
        queryFn: getMyAddress,
        enabled: !!session?.user && enabled,
        retry: false,
    });

    const [activeThumb, setActiveThumb] = useState(0);
    const [duration, setDuration] = useState<30 | 60>(30);
    const [startDate, setStartDate] = useState(todayIso());
    const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod | null>(null);
    const [zipInput, setZipInput] = useState<string | null>(null);
    const [checkedZip, setCheckedZip] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const effectiveZipInput = zipInput ?? address?.postalCode?.trim() ?? "";
    const normalizedZip = effectiveZipInput.replace(/\D/g, "").slice(0, 5);
    const effectiveCheckedZip = (checkedZip ?? address?.postalCode?.trim() ?? "").replace(/\D/g, "").slice(0, 5);
    const effectiveFulfillment: FulfillmentMethod | null =
        fulfillmentMethod ??
        (kit?.offersShipping
            ? "SHIPPING"
            : kit?.offersPickup
                ? "PICKUP"
                : kit?.offersLocalDelivery
                    ? "LOCAL_DELIVERY"
                    : null);

    const { data: shippingRateData, isFetching: checkingZip, isError: shippingRateError } = useQuery({
        queryKey: ["marketplace", "kit-shipping-rate", kitId, normalizedZip],
        queryFn: () => getMarketplaceKitShippingRate(kitId, normalizedZip),
        enabled: normalizedZip.length >= 3 && enabled && Boolean(kit),
        retry: false,
    });

    const eligibility = shippingRateData?.eligibility;
    const shippingEstimate = shippingRateData?.shippingEstimate;

    const offeredOptions = useMemo(() => {
        if (!kit) return [];
        const opts: { method: FulfillmentMethod; label: string; desc: string; fee: number }[] = [];
        if (kit.offersShipping) {
            const liveQuote = shippingEstimate?.valid ? shippingEstimate.recommended : null;
            opts.push({
                method: "SHIPPING",
                label: liveQuote ? `Seller Shipping (${liveQuote.carrier})` : "Seller Shipping",
                desc: liveQuote
                    ? `${liveQuote.service} · Est. ${liveQuote.estimatedDeliveryWindow} (Zone ${shippingEstimate?.zone})`
                    : "Shipped directly by the seller with return label instructions",
                fee: liveQuote ? liveQuote.rate : Number(kit.shippingFee ?? 0),
            });
        }
        if (kit.offersPickup) {
            opts.push({
                method: "PICKUP",
                label: "Local Pickup",
                desc: `Pick up in ${kit.seller.city}${kit.seller.state ? `, ${kit.seller.state}` : ""}`,
                fee: 0,
            });
        }
        if (kit.offersLocalDelivery) {
            const rad = ` within ${kit.localDeliveryRadiusMiles ?? 25}-mile radius`;
            opts.push({
                method: "LOCAL_DELIVERY",
                label: "Local Delivery",
                desc: `Flat-rate hand-delivery${rad}`,
                fee: Number(kit.localDeliveryFee ?? 0),
            });
        }
        return opts;
    }, [kit, shippingEstimate]);

    if (!enabled) {
        return (
            <div className="cb">
                <section
                    style={{
                        maxWidth: "var(--cb-max)",
                        margin: "0 auto",
                        padding: "96px 24px",
                        textAlign: "center",
                    }}
                >
                    <div
                        style={{
                            maxWidth: 560,
                            margin: "0 auto",
                            background: "var(--cb-lavender)",
                            border: "1px solid var(--cb-line)",
                            borderRadius: "var(--cb-r-card)",
                            padding: "48px 32px",
                            boxShadow: "var(--cb-shadow-sm)",
                        }}
                    >
                        <span className="eyebrow">Coming Soon</span>
                        <h1 style={{ fontSize: "clamp(1.8rem, 3vw, 2.5rem)", marginTop: 12, marginBottom: 14 }}>
                            Local Marketplace Launching Soon
                        </h1>
                        <p style={{ color: "var(--cb-ink-muted)", fontSize: 16, lineHeight: 1.6, marginBottom: 28 }}>
                            We&apos;re putting the finishing touches on our curated local seller marketplace. In the meantime, explore CeleBrease Original holiday décor kits.
                        </p>
                        <Link href="/shop-kits" className="btn-primary">
                            Browse Holiday Kits →
                        </Link>
                    </div>
                </section>
            </div>
        );
    }

    if (isLoading && !kit) {
        return (
            <div className="flex-1 flex justify-center items-center py-28">
                <Spinner className="size-10 stroke-primary" />
            </div>
        );
    }

    if (isError || !kit) {
        return (
            <div className="cb">
                <section style={{ maxWidth: "var(--cb-max)", margin: "0 auto", padding: "80px 24px" }}>
                    <div className="rounded-2xl border p-8 bg-destructive/5 space-y-4">
                        <h1 className="text-2xl font-bold">Listing Not Found</h1>
                        <p className="text-muted-foreground">This marketplace kit may have been removed or is no longer available.</p>
                        <Link href="/shop-kits" className="btn-primary">Back to Shop Kits</Link>
                    </div>
                </section>
            </div>
        );
    }

    const images = (kit.images ?? []).map((src) => resolveImageUrl(src)).filter(Boolean);
    const title = kit.title || `${kit.holiday?.name ?? "Holiday"} ${TIER_LABEL[kit.tier]} Kit`;
    const price30 = Number(kit.price30Day);
    const price60 = Number(kit.price60Day);
    const rentalFee = duration === 30 ? price30 : price60;
    const deposit = Number(kit.deposit);
    const buyerFeePct = config?.fees?.buyerFeePct ?? 0.05;
    const buyerFeeMin = config?.fees?.buyerFeeMin ?? 2.99;
    const serviceFee = Math.round(Math.max(rentalFee * buyerFeePct, buyerFeeMin) * 100) / 100;
    const selectedOption = offeredOptions.find((o) => o.method === effectiveFulfillment) ?? offeredOptions[0];
    const fulfillmentFee = selectedOption?.fee ?? 0;
    const totalDue = rentalFee + serviceFee + fulfillmentFee + deposit;
    const endDate = addDaysIso(startDate, duration);

    const scope = config?.scope ?? "LOCAL";
    const requiresRegionMatch =
        scope === "LOCAL" || effectiveFulfillment === "PICKUP" || effectiveFulfillment === "LOCAL_DELIVERY";
    const zipChecked = normalizedZip.length >= 3 || effectiveCheckedZip.length >= 5;
    const zipEligible = !requiresRegionMatch || (zipChecked && eligibility?.inRegion === true);
    const outOfStock = kit.sellerStock <= 0;

    const handleAddToCart = async () => {
        if (!session?.user) {
            router.push("/signin");
            return;
        }
        if (!selectedOption) {
            toast.error("Please select a fulfillment method");
            return;
        }
        if (!zipEligible) {
            toast.error("Please enter an eligible ZIP code for this fulfillment option.");
            return;
        }
        if (!startDate || !endDate) {
            toast.error("Please choose a valid start date.");
            return;
        }

        setSubmitting(true);
        try {
            await addToCart({
                holidayId: kit.holidayId,
                kitId: kit.id,
                duration: duration === 60 ? "SIXTY_DAY" : "THIRTY_DAY",
                startDate,
                endDate,
                fulfillmentMethod: selectedOption.method,
                destinationZip: normalizedZip.length >= 3 ? normalizedZip : undefined,
            });
            trackAddToCart({
                value: rentalFee,
                item: {
                    item_id: kit.id,
                    item_name: title,
                    item_category: kit.holiday?.category ?? "Marketplace",
                    item_category2: kit.holiday?.name,
                    item_variant: kit.tier,
                    item_brand: kit.seller?.displayName || "Marketplace Seller",
                    price: rentalFee,
                },
                extra: {
                    duration_days: duration,
                    fulfillment_method: selectedOption.method,
                    source_type: "marketplace_seller",
                },
            });
            toast.success("Added to cart!");
            router.push("/cart");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to add to cart");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="cb">
            {/* Breadcrumb */}
            <nav
                aria-label="Breadcrumb"
                style={{
                    maxWidth: "var(--cb-max)",
                    margin: "0 auto",
                    padding: "22px 24px 0",
                    fontSize: 13,
                    color: "var(--cb-ink-muted)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexWrap: "wrap",
                }}
            >
                <Link href="/" style={{ color: "var(--cb-purple)", fontWeight: 500 }}>Home</Link>
                <span style={{ color: "var(--cb-ink-soft)" }}>/</span>
                <Link href="/shop-kits" style={{ color: "var(--cb-purple)", fontWeight: 500 }}>Shop Kits</Link>
                <span style={{ color: "var(--cb-ink-soft)" }}>/</span>
                <span aria-current="page">{title}</span>
            </nav>

            <div className="max-w-[1280px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
                {/* LEFT: Gallery */}
                <div className="space-y-6 order-1 lg:order-none lg:col-start-1 lg:row-start-1">
                    <div className="rounded-[22px] overflow-hidden border bg-muted aspect-square" style={{ borderColor: "var(--cb-line)" }}>
                        {images[activeThumb] ? (
                            <img
                                src={images[activeThumb]}
                                alt={`${title} photo ${activeThumb + 1}`}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-6xl" style={{ background: "var(--cb-lavender)" }}>
                                🎁
                            </div>
                        )}
                    </div>

                    {images.length > 1 && (
                        <div className="grid grid-cols-4 gap-3">
                            {images.map((src, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setActiveThumb(idx)}
                                    className={`aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                                        activeThumb === idx ? "border-primary ring-2 ring-primary/20" : "border-transparent opacity-75 hover:opacity-100"
                                    }`}
                                >
                                    <img src={src} alt="" className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* RIGHT: Booking Panel (appears right after gallery on mobile) */}
                <aside className="space-y-6 order-2 lg:order-none lg:col-start-2 lg:row-start-1 lg:row-span-2">
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full"
                                style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                            >
                                {TIER_LABEL[kit.tier]} Tier
                            </span>
                            {kit.holiday?.name && (
                                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-muted text-muted-foreground">
                                    {kit.holiday.name}
                                </span>
                            )}
                            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                {outOfStock ? "Out of stock" : `${kit.sellerStock} available`}
                            </span>
                        </div>

                        <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{title}</h1>

                        {kit.description && (
                            <p className="text-base leading-relaxed" style={{ color: "var(--cb-ink-muted)" }}>
                                {kit.description}
                            </p>
                        )}
                    </div>

                    {/* Seller Card */}
                    <Link
                        href={`/shop/${kit.seller.slug}`}
                        className="flex items-center justify-between gap-4 p-4 rounded-2xl border transition-shadow hover:shadow-md bg-white dark:bg-card"
                        style={{ borderColor: "var(--cb-line)" }}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div
                                className="size-12 rounded-full flex items-center justify-center font-bold text-lg shrink-0"
                                style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                            >
                                {kit.seller.logo ? (
                                    <img src={resolveImageUrl(kit.seller.logo)} alt={kit.seller.displayName} className="w-full h-full object-cover rounded-full" />
                                ) : (
                                    kit.seller.displayName.charAt(0).toUpperCase()
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="font-bold text-base truncate">{kit.seller.displayName}</div>
                                <div className="text-xs" style={{ color: "var(--cb-ink-muted)" }}>
                                    {kit.seller.city}{kit.seller.state ? `, ${kit.seller.state}` : ""} · {kit.seller.type === "BUSINESS" ? "Local Business" : "Independent Creator"}
                                </div>
                            </div>
                        </div>
                        <span className="text-xs font-semibold shrink-0" style={{ color: "var(--cb-purple)" }}>
                            Visit shop →
                        </span>
                    </Link>

                    {/* Duration */}
                    <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--cb-ink-muted)" }}>
                            Rental Duration
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {([30, 60] as const).map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => setDuration(d)}
                                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                                        duration === d ? "border-primary bg-primary/5 ring-2 ring-primary/15" : "border-border bg-white dark:bg-card"
                                    }`}
                                >
                                    <div className="text-sm font-semibold">{d} days</div>
                                    <div className="text-lg font-bold">{fmtMoney(d === 30 ? price30 : price60)}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Start Date */}
                    <div className="space-y-2">
                        <label htmlFor="mk-start-date" className="block text-xs font-bold uppercase tracking-wider" style={{ color: "var(--cb-ink-muted)" }}>
                            Start Date
                        </label>
                        <input
                            id="mk-start-date"
                            type="date"
                            value={startDate}
                            min={todayIso()}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border bg-white dark:bg-card text-sm"
                            style={{ borderColor: "var(--cb-line)" }}
                        />
                    </div>

                    {/* Fulfillment Picker */}
                    <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--cb-ink-muted)" }}>
                            Fulfillment Option
                        </div>
                        <div className="space-y-2.5">
                            {offeredOptions.map((opt) => (
                                <label
                                    key={opt.method}
                                    className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                                        selectedOption?.method === opt.method ? "border-primary bg-primary/5" : "border-border bg-white dark:bg-card"
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="fulfillment"
                                        checked={selectedOption?.method === opt.method}
                                        onChange={() => setFulfillmentMethod(opt.method)}
                                        className="mt-1 accent-primary"
                                    />
                                    <div className="flex-1">
                                        <div className="font-semibold text-sm">{opt.label}</div>
                                        <div className="text-xs text-muted-foreground">{opt.desc}</div>
                                    </div>
                                    <div className="font-bold text-sm">
                                        {opt.fee === 0 ? "FREE" : fmtMoney(opt.fee)}
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Auto-Calculating ZIP Shipping & Region Estimator */}
                    <div className="rounded-2xl border p-4 space-y-2.5 bg-white dark:bg-card" style={{ borderColor: "var(--cb-line)" }}>
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="mk-zip" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Destination ZIP (Auto-Calculates Shipping &amp; Pickup)
                            </label>
                            {checkingZip && (
                                <span className="text-[11px] font-semibold" style={{ color: "var(--cb-purple)" }}>
                                    Calculating…
                                </span>
                            )}
                        </div>
                        {scope === "LOCAL" && config?.regions?.length ? (
                            <p className="text-xs text-muted-foreground">
                                Local pickup regions: {config.regions.map((r) => r.name).join(" & ")}
                            </p>
                        ) : null}
                        <div className="flex gap-2">
                            <input
                                id="mk-zip"
                                type="text"
                                inputMode="numeric"
                                maxLength={5}
                                placeholder="Enter ZIP (e.g. 94107 or 10001)"
                                value={effectiveZipInput}
                                onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, "").slice(0, 5);
                                    setZipInput(digits);
                                    setCheckedZip(digits);
                                }}
                                className="flex-1 h-10 px-3 rounded-xl border bg-background text-sm"
                            />
                            {normalizedZip.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setZipInput("");
                                        setCheckedZip("");
                                    }}
                                    className="px-3.5 h-10 rounded-xl border text-xs font-semibold text-muted-foreground hover:bg-muted/50"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        {normalizedZip.length > 0 && normalizedZip.length < 3 && (
                            <p id="mk-zip-hint" className="text-xs text-muted-foreground">
                                Type {3 - normalizedZip.length} more digit{3 - normalizedZip.length === 1 ? "" : "s"} to auto-calculate UPS vs. FedEx rates…
                            </p>
                        )}
                        <div aria-live="polite" className="space-y-2">
                            {(shippingRateError || (normalizedZip.length >= 3 && shippingEstimate && !shippingEstimate.valid)) && (
                                <p className="text-xs text-amber-600">
                                    Unable to calculate carrier rates for this ZIP right now.
                                </p>
                            )}
                            {shippingEstimate?.valid && shippingEstimate.recommended && (
                                <div className="rounded-xl border p-3 space-y-1 bg-muted/20" style={{ borderColor: "var(--cb-line)" }}>
                                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                                        <span style={{ color: "var(--cb-purple)" }}>
                                            Estimated delivery: {shippingEstimate.recommended.estimatedDeliveryWindow}
                                        </span>
                                        <span className="font-bold text-foreground">
                                            {fmtMoney(shippingEstimate.recommended.rate)}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        Best rate auto-selected via {shippingEstimate.recommended.service}
                                    </p>
                                </div>
                            )}
                            {zipChecked && eligibility && (
                                <p className={`text-xs font-semibold ${eligibility.inRegion ? "text-emerald-600" : "text-amber-600"}`}>
                                    {eligibility.inRegion
                                        ? `✓ Local pickup & delivery eligible in ${eligibility.regionName ?? "active region"}`
                                        : scope === "LOCAL"
                                            ? "✕ This ZIP is outside our currently active local regions."
                                            : effectiveFulfillment === "SHIPPING"
                                                ? "✓ Nationwide shipping available to this ZIP."
                                                : "✕ Pickup and local delivery require being in the seller's region. Select Seller Shipping above."}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Price Breakdown */}
                    <div className="rounded-2xl border p-5 space-y-2.5 bg-white dark:bg-card" style={{ borderColor: "var(--cb-line)" }}>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Rental ({duration} days)</span>
                            <span className="font-semibold">{fmtMoney(rentalFee)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Service fee</span>
                            <span className="font-semibold">{fmtMoney(serviceFee)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{selectedOption?.label ?? "Fulfillment"}</span>
                            <span className="font-semibold">{fulfillmentFee === 0 ? "FREE" : fmtMoney(fulfillmentFee)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Refundable deposit</span>
                            <span className="font-semibold" style={{ color: "var(--cb-purple)" }}>{fmtMoney(deposit)}</span>
                        </div>
                        <div className="border-t pt-2.5 flex justify-between items-baseline" style={{ borderColor: "var(--cb-line)" }}>
                            <span className="font-bold">Total due today</span>
                            <span className="text-2xl font-extrabold" style={{ color: "var(--cb-purple)" }}>{fmtMoney(totalDue)}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleAddToCart}
                        disabled={submitting || outOfStock || !zipEligible}
                        className="w-full h-14 rounded-full font-bold text-white text-base transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:opacity-95"
                        style={{ background: "var(--cb-gradient-h)" }}
                    >
                        {outOfStock
                            ? "Currently Out of Stock"
                            : !zipEligible
                                ? "Enter Eligible ZIP to Book"
                                : submitting
                                    ? "Adding to Cart…"
                                    : `Add to Cart · ${fmtMoney(totalDue)}`}
                    </button>
                </aside>

                {/* Included items (appears below booking panel on mobile, left column on desktop) */}
                {kit.includedItems?.length > 0 && (
                    <div className="rounded-[22px] border p-6 bg-white dark:bg-card order-3 lg:order-none lg:col-start-1 lg:row-start-2" style={{ borderColor: "var(--cb-line)" }}>
                        <h2 className="text-xl font-bold mb-4 text-foreground">What&apos;s Included</h2>
                        <ul className="space-y-2.5">
                            {kit.includedItems.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                                    <span style={{ color: "var(--cb-purple)", fontWeight: 700 }}>✓</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
