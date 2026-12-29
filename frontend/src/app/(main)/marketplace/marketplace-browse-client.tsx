"use client";

import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { ApiHoliday, getHolidays, getMarketplaceKits, KitTier, MarketplaceConfig, MarketplaceKit } from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

const TIERS: { label: string; value: "" | KitTier }[] = [
    { label: "All Tiers", value: "" },
    { label: "Starter", value: "STARTER" },
    { label: "Premium", value: "PREMIUM" },
    { label: "Ultimate", value: "ULTIMATE" },
];

const TIER_LABEL: Record<KitTier, string> = {
    STARTER: "Starter",
    PREMIUM: "Premium",
    ULTIMATE: "Ultimate",
};

export function MarketplaceBrowseClient({
    initialConfig,
    initialKits,
    initialHolidays,
}: {
    initialConfig: MarketplaceConfig | null;
    initialKits: MarketplaceKit[];
    initialHolidays: ApiHoliday[];
}) {
    const { config: clientConfig, enabled: clientEnabled } = useMarketplaceConfig();
    const config = clientConfig ?? initialConfig;
    const enabled = clientConfig ? clientEnabled : initialConfig?.enabled === true;

    const [holidayId, setHolidayId] = useState("");
    const [tier, setTier] = useState<"" | KitTier>("");
    const [zipInput, setZipInput] = useState("");
    const [appliedZip, setAppliedZip] = useState("");
    const [zipError, setZipError] = useState<string | null>(null);

    const { data: kitsData, isFetching } = useQuery({
        queryKey: ["marketplace", "kits", "browse", { zip: appliedZip }],
        queryFn: () => getMarketplaceKits(appliedZip ? { zip: appliedZip } : undefined),
        initialData: !appliedZip ? { items: initialKits } : undefined,
        placeholderData: (prev) => prev,
        staleTime: 60 * 1000,
        enabled,
    });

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

    const kits: MarketplaceKit[] = (kitsData?.items ?? []).filter((kit) => {
        if (holidayId && kit.holidayId !== holidayId) return false;
        if (tier && kit.tier !== tier) return false;
        if (appliedZip && kit.bookableForZip === false) return false;
        return true;
    });
    const holidays = initialHolidays;
    const regionNames =
        config?.scope === "LOCAL" && config.regions?.length
            ? config.regions.map((r) => r.name).join(" & ")
            : null;

    const handleZipSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = zipInput.trim();
        if (!trimmed) {
            setZipError(null);
            setAppliedZip("");
            return;
        }
        if (!/^\d{5}$/.test(trimmed)) {
            setZipError("Enter a valid 5-digit US ZIP code (e.g. 94107).");
            return;
        }
        setZipError(null);
        setAppliedZip(trimmed);
    };

    return (
        <div className="cb">
            <section
                style={{
                    maxWidth: "var(--cb-max)",
                    margin: "0 auto",
                    padding: "48px 24px 72px",
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                        gap: 20,
                        marginBottom: 28,
                    }}
                >
                    <div>
                        <span
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                background: "var(--cb-gradient-soft)",
                                color: "var(--cb-purple)",
                                fontSize: 12,
                                fontWeight: 700,
                                letterSpacing: "0.06em",
                                textTransform: "uppercase",
                                padding: "5px 12px",
                                borderRadius: "var(--cb-r-pill)",
                                marginBottom: 10,
                            }}
                        >
                            ✦ Community &amp; Local Sellers
                        </span>
                        <h1
                            style={{
                                fontFamily: "var(--font-playfair), serif",
                                fontSize: "clamp(28px, 4vw, 42px)",
                                fontWeight: 700,
                                color: "var(--cb-ink)",
                                margin: 0,
                                lineHeight: 1.15,
                            }}
                        >
                            Decor Marketplace
                        </h1>
                        <p
                            style={{
                                color: "var(--cb-ink-2)",
                                fontSize: 16,
                                marginTop: 8,
                                maxWidth: 660,
                                lineHeight: 1.55,
                            }}
                        >
                            Rent curated holiday and celebration kits directly from neighbors, independent stylists, and local party shops—with flexible local pickup, doorstep delivery, or shipping.
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
                            {[
                                "✓ Everyday Hosts & Local Pros",
                                "✓ Local Pickup, Delivery or Shipping",
                                "✓ Verified Pricing & Damage Protection",
                            ].map((item) => (
                                <span
                                    key={item}
                                    style={{
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        color: "var(--cb-ink)",
                                        background: "#fff",
                                        border: "1px solid var(--cb-line)",
                                        padding: "5px 11px",
                                        borderRadius: "var(--cb-r-pill)",
                                    }}
                                >
                                    {item}
                                </span>
                            ))}
                        </div>
                    </div>

                    <Link
                        href="/sell"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "11px 20px",
                            borderRadius: "var(--cb-r-pill)",
                            background: "var(--cb-gradient)",
                            color: "#fff",
                            fontWeight: 600,
                            fontSize: 14,
                            textDecoration: "none",
                        }}
                    >
                        List Your Decor →
                    </Link>
                </div>

                {/* Regional availability notice */}
                {regionNames && (
                    <div
                        style={{
                            background: "var(--cb-gradient-soft)",
                            border: "1px solid var(--cb-line)",
                            borderRadius: "var(--cb-r-card)",
                            padding: "12px 16px",
                            fontSize: 14,
                            color: "var(--cb-ink)",
                            marginBottom: 24,
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                        }}
                    >
                        <span>
                            <strong>Local Launch:</strong> Marketplace bookings are currently available in{" "}
                            <strong>{regionNames}</strong>.
                        </span>
                        <span style={{ color: "var(--cb-ink-2)", fontSize: 13 }}>
                            Enter your ZIP below to check eligibility.
                        </span>
                    </div>
                )}

                {/* Filters */}
                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 12,
                        alignItems: "center",
                        padding: "16px",
                        borderRadius: "var(--cb-r-card)",
                        border: "1px solid var(--cb-line)",
                        background: "var(--cb-surface, #fff)",
                        marginBottom: 32,
                    }}
                >
                    <select
                        aria-label="Filter by holiday"
                        value={holidayId}
                        onChange={(e) => setHolidayId(e.target.value)}
                        style={{
                            padding: "9px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--cb-line)",
                            fontSize: 14,
                            background: "#fff",
                            color: "var(--cb-ink)",
                            minWidth: 180,
                        }}
                    >
                        <option value="">All Holidays</option>
                        {holidays.map((h) => (
                            <option key={h.id} value={h.id}>
                                {h.name}
                            </option>
                        ))}
                    </select>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {TIERS.map((t) => {
                            const active = tier === t.value;
                            return (
                                <button
                                    key={t.label}
                                    type="button"
                                    onClick={() => setTier(t.value)}
                                    style={{
                                        padding: "8px 14px",
                                        borderRadius: "var(--cb-r-pill)",
                                        border: active
                                            ? "1px solid var(--cb-purple)"
                                            : "1px solid var(--cb-line)",
                                        background: active ? "var(--cb-gradient-soft)" : "#fff",
                                        color: active ? "var(--cb-purple)" : "var(--cb-ink-2)",
                                        fontWeight: active ? 600 : 500,
                                        fontSize: 13.5,
                                        cursor: "pointer",
                                    }}
                                >
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>

                    <form
                        onSubmit={handleZipSubmit}
                        style={{ display: "flex", gap: 8, marginLeft: "auto", flexWrap: "wrap", alignItems: "center" }}
                    >
                        <input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            aria-label="Local pickup ZIP code"
                            aria-invalid={zipError ? "true" : undefined}
                            placeholder="Local pickup ZIP"
                            value={zipInput}
                            onChange={(e) => {
                                const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 5);
                                setZipInput(digitsOnly);
                                if (zipError) setZipError(null);
                                if (digitsOnly.length === 5) {
                                    setAppliedZip(digitsOnly);
                                } else if (digitsOnly.length === 0) {
                                    setAppliedZip("");
                                }
                            }}
                            style={{
                                padding: "8px 14px",
                                borderRadius: "var(--cb-r-pill)",
                                border: zipError ? "1.5px solid #dc2626" : "1.5px solid var(--cb-line)",
                                background: "#fff",
                                color: "var(--cb-ink)",
                                fontSize: 14,
                                width: 170,
                            }}
                        />
                        {appliedZip && (
                            <button
                                type="button"
                                onClick={() => {
                                    setZipInput("");
                                    setAppliedZip("");
                                    setZipError(null);
                                }}
                                style={{
                                    padding: "8px 12px",
                                    borderRadius: "var(--cb-r-pill)",
                                    border: "1px solid var(--cb-line)",
                                    background: "#fff",
                                    color: "var(--cb-ink-2)",
                                    fontSize: 13,
                                    cursor: "pointer",
                                }}
                            >
                                Clear
                            </button>
                        )}
                    </form>
                </div>

                {zipError && (
                    <p role="alert" style={{ color: "#dc2626", fontSize: 13, fontWeight: 500, margin: "-20px 0 20px 4px" }}>
                        {zipError}
                    </p>
                )}

                {appliedZip && !zipError && (
                    <p aria-live="polite" style={{ color: "var(--cb-ink-muted)", fontSize: 13.5, margin: "-20px 0 20px 4px" }}>
                        {isFetching ? `Checking local pickup & delivery for ${appliedZip}…` : (
                            <>
                                Local pickup &amp; delivery for ZIP <strong>{appliedZip}</strong> ·{" "}
                                {kits.filter((k) => k.bookableForZip !== false).length} of {kits.length} kits available
                            </>
                        )}
                    </p>
                )}

                {/* Grid */}
                {isFetching && !kits.length ? (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                            gap: 24,
                        }}
                    >
                        {[1, 2, 3, 4].map((n) => (
                            <div
                                key={n}
                                style={{
                                    height: 360,
                                    borderRadius: "var(--cb-r-card)",
                                    background: "var(--cb-line)",
                                    opacity: 0.35,
                                }}
                            />
                        ))}
                    </div>
                ) : kits.length === 0 ? (
                    <div
                        style={{
                            border: "1px dashed var(--cb-line)",
                            borderRadius: "var(--cb-r-card)",
                            padding: "56px 24px",
                            textAlign: "center",
                        }}
                    >
                        <h2
                            style={{
                                fontFamily: "var(--font-playfair), serif",
                                fontSize: 22,
                                color: "var(--cb-ink)",
                                margin: "0 0 8px",
                            }}
                        >
                            No seller kits match these filters yet
                        </h2>
                        <p style={{ color: "var(--cb-ink-2)", fontSize: 15, margin: "0 0 20px" }}>
                            Try clearing your filters, or be one of the first local sellers to list a kit.
                        </p>
                        <Link
                            href="/sell"
                            style={{
                                display: "inline-flex",
                                padding: "10px 18px",
                                borderRadius: "var(--cb-r-pill)",
                                background: "var(--cb-gradient)",
                                color: "#fff",
                                fontWeight: 600,
                                fontSize: 14,
                                textDecoration: "none",
                            }}
                        >
                            Become a Seller
                        </Link>
                    </div>
                ) : (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                            gap: 24,
                        }}
                    >
                        {kits.map((kit) => {
                            const cover = kit.images?.[0]
                                ? resolveImageUrl(kit.images[0])
                                : kit.holiday?.image
                                  ? resolveImageUrl(kit.holiday.image)
                                  : "";
                            return (
                                <Link
                                    key={kit.id}
                                    href={`/marketplace/kits/${kit.id}`}
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        borderRadius: "var(--cb-r-card)",
                                        border: "1px solid var(--cb-line)",
                                        background: "#fff",
                                        overflow: "hidden",
                                        textDecoration: "none",
                                        color: "inherit",
                                    }}
                                >
                                    <div
                                        style={{
                                            position: "relative",
                                            aspectRatio: "4 / 3",
                                            background: "#f4f2f7",
                                            overflow: "hidden",
                                        }}
                                    >
                                        {cover && (
                                            <img
                                                src={cover}
                                                alt={kit.title || kit.holiday?.name || "Seller kit"}
                                                style={{
                                                    width: "100%",
                                                    height: "100%",
                                                    objectFit: "cover",
                                                }}
                                            />
                                        )}
                                        <span
                                            style={{
                                                position: "absolute",
                                                top: 12,
                                                left: 12,
                                                background: "rgba(255,255,255,0.92)",
                                                color: "var(--cb-ink)",
                                                fontSize: 11.5,
                                                fontWeight: 700,
                                                padding: "4px 10px",
                                                borderRadius: "var(--cb-r-pill)",
                                            }}
                                        >
                                            {TIER_LABEL[kit.tier]}
                                        </span>
                                        {appliedZip && kit.bookableForZip === false && (
                                            <span
                                                style={{
                                                    position: "absolute",
                                                    top: 12,
                                                    right: 12,
                                                    background: "#fee2e2",
                                                    color: "#991b1b",
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    padding: "4px 9px",
                                                    borderRadius: "var(--cb-r-pill)",
                                                }}
                                            >
                                                Outside ZIP
                                            </span>
                                        )}
                                    </div>

                                    <div
                                        style={{
                                            padding: 16,
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: 6,
                                            flex: 1,
                                        }}
                                    >
                                        {kit.holiday?.name && (
                                            <span
                                                style={{
                                                    fontSize: 12,
                                                    fontWeight: 600,
                                                    color: "var(--cb-purple)",
                                                    textTransform: "uppercase",
                                                    letterSpacing: "0.05em",
                                                }}
                                            >
                                                {kit.holiday.name}
                                            </span>
                                        )}
                                        <h3
                                            style={{
                                                fontSize: 17,
                                                fontWeight: 700,
                                                margin: 0,
                                                color: "var(--cb-ink)",
                                            }}
                                        >
                                            {kit.title || `${kit.holiday?.name ?? ""} ${TIER_LABEL[kit.tier]} Kit`}
                                        </h3>
                                        <p
                                            style={{
                                                fontSize: 13,
                                                color: "var(--cb-ink-2)",
                                                margin: 0,
                                            }}
                                        >
                                            Sold by <strong>{kit.seller.displayName}</strong> · {kit.seller.city}
                                        </p>

                                        <div
                                            style={{
                                                display: "flex",
                                                flexWrap: "wrap",
                                                gap: 6,
                                                marginTop: 6,
                                            }}
                                        >
                                            {kit.offersShipping && (
                                                <span
                                                    style={{
                                                        fontSize: 11.5,
                                                        padding: "2px 8px",
                                                        borderRadius: 6,
                                                        background: "#f3f4f6",
                                                        color: "#374151",
                                                    }}
                                                >
                                                    Shipping
                                                </span>
                                            )}
                                            {kit.offersPickup && (
                                                <span
                                                    style={{
                                                        fontSize: 11.5,
                                                        padding: "2px 8px",
                                                        borderRadius: 6,
                                                        background: "#f3f4f6",
                                                        color: "#374151",
                                                    }}
                                                >
                                                    Pickup
                                                </span>
                                            )}
                                            {kit.offersLocalDelivery && (
                                                <span
                                                    style={{
                                                        fontSize: 11.5,
                                                        padding: "2px 8px",
                                                        borderRadius: 6,
                                                        background: "#f3f4f6",
                                                        color: "#374151",
                                                    }}
                                                >
                                                    Local Delivery
                                                </span>
                                            )}
                                        </div>

                                        <div
                                            style={{
                                                marginTop: "auto",
                                                paddingTop: 12,
                                                display: "flex",
                                                alignItems: "baseline",
                                                justifyContent: "space-between",
                                                borderTop: "1px solid var(--cb-line)",
                                            }}
                                        >
                                            <span
                                                style={{
                                                    fontSize: 18,
                                                    fontWeight: 700,
                                                    color: "var(--cb-ink)",
                                                }}
                                            >
                                                ${Number(kit.price30Day).toFixed(0)}
                                                <span
                                                    style={{
                                                        fontSize: 12.5,
                                                        fontWeight: 500,
                                                        color: "var(--cb-ink-2)",
                                                    }}
                                                >
                                                    {" "}
                                                    / 30 days
                                                </span>
                                            </span>
                                            <span
                                                style={{
                                                    fontSize: 13.5,
                                                    fontWeight: 600,
                                                    color: "var(--cb-purple)",
                                                }}
                                            >
                                                View Kit →
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
