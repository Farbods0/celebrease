"use client";

import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { getMarketplaceKits, KitTier, MarketplaceKit } from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

const TIER_LABEL: Record<KitTier, string> = {
    STARTER: "Starter",
    PREMIUM: "Premium",
    ULTIMATE: "Ultimate",
};

export function LocalSellersSection({
    holidayId,
    holidayName,
    initialKits,
}: {
    holidayId: string;
    holidayName: string;
    initialKits?: MarketplaceKit[];
}) {
    const { config, enabled } = useMarketplaceConfig();

    const { data, isLoading } = useQuery({
        queryKey: ["marketplace", "kits", { holidayId }],
        queryFn: () => getMarketplaceKits({ holidayId }),
        initialData: initialKits !== undefined ? { items: initialKits } : undefined,
        staleTime: 30 * 1000,
        enabled,
    });

    if (!enabled) return null;

    const kits = data?.items ?? [];
    if (!isLoading && kits.length === 0) return null;

    const regionLabel =
        config?.scope === "LOCAL" && config.regions?.length
            ? config.regions.map((r) => r.name).join(" & ")
            : null;

    const isSingle = !isLoading && kits.length === 1;
    const gridClass =
        kits.length === 2
            ? "grid grid-cols-1 md:grid-cols-2 gap-5"
            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5";

    return (
        <section
            aria-labelledby="local-sellers-heading"
            style={{
                marginTop: 28,
                marginBottom: 28,
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    flexWrap: "wrap",
                    gap: 12,
                    marginBottom: 16,
                }}
            >
                <div>
                    <span className="eyebrow">Community Marketplace</span>
                    <h2
                        id="local-sellers-heading"
                        className="text-foreground"
                        style={{
                            fontSize: "clamp(1.4rem, 2.5vw, 1.9rem)",
                            marginTop: 4,
                        }}
                    >
                        From Local Sellers
                    </h2>
                    {regionLabel && (
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Currently available in {regionLabel}
                        </p>
                    )}
                </div>
                <Link
                    href="/sell"
                    className="text-sm font-semibold text-primary hover:underline"
                >
                    List your {holidayName} kit →
                </Link>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="h-64 rounded-2xl animate-pulse"
                            style={{ background: "var(--cb-lavender)" }}
                        />
                    ))}
                </div>
            ) : isSingle ? (
                (() => {
                    const kit = kits[0];
                    const thumb = resolveImageUrl(kit.images?.[0]);
                    const title = kit.title || `${holidayName} ${TIER_LABEL[kit.tier]} Kit`;
                    return (
                        <Link
                            key={kit.id}
                            href={`/marketplace/kits/${kit.id}`}
                            className="group rounded-[22px] border border-border overflow-hidden bg-white dark:bg-card transition-all hover:shadow-lg flex flex-col sm:flex-row"
                        >
                            <div className="relative aspect-[4/3] sm:aspect-auto sm:w-72 sm:shrink-0 overflow-hidden bg-muted">
                                {thumb ? (
                                    <img
                                        src={thumb}
                                        alt={title}
                                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-3xl bg-muted">
                                        🎁
                                    </div>
                                )}
                                <span
                                    className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                                    style={{
                                        background: "rgba(255,255,255,0.92)",
                                        color: "var(--cb-purple)",
                                    }}
                                >
                                    {TIER_LABEL[kit.tier]}
                                </span>
                            </div>

                            <div className="p-5 sm:p-6 flex flex-col justify-between gap-4 flex-1">
                                <div className="space-y-2">
                                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-muted-foreground">
                                        Sold by {kit.seller.displayName} · {kit.seller.city}
                                    </div>
                                    <h3
                                        className="text-xl sm:text-2xl font-bold leading-snug text-foreground"
                                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                    >
                                        {title}
                                    </h3>
                                    {kit.description && (
                                        <p className="text-sm text-muted-foreground line-clamp-2 max-w-2xl">
                                            {kit.description}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {kit.offersShipping && (
                                            <span className="text-xs px-2.5 py-0.5 rounded-full border border-border text-muted-foreground">
                                                Shipping
                                            </span>
                                        )}
                                        {kit.offersPickup && (
                                            <span className="text-xs px-2.5 py-0.5 rounded-full border border-border text-muted-foreground">
                                                Local Pickup
                                            </span>
                                        )}
                                        {kit.offersLocalDelivery && (
                                            <span className="text-xs px-2.5 py-0.5 rounded-full border border-border text-muted-foreground">
                                                Local Delivery
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-border">
                                    <div>
                                        <span className="text-2xl font-bold text-foreground">
                                            ${Number(kit.price30Day)}
                                        </span>
                                        <span className="text-xs ml-1 text-muted-foreground">
                                            / 30 days
                                        </span>
                                    </div>
                                    <span
                                        className="inline-flex items-center px-4 py-2 rounded-full text-xs font-bold text-white"
                                        style={{ background: "var(--cb-gradient-h)" }}
                                    >
                                        View &amp; Book →
                                    </span>
                                </div>
                            </div>
                        </Link>
                    );
                })()
            ) : (
                <div className={gridClass}>
                    {kits.map((kit) => {
                        const thumb = resolveImageUrl(kit.images?.[0]);
                        const title = kit.title || `${holidayName} ${TIER_LABEL[kit.tier]} Kit`;
                        return (
                            <Link
                                key={kit.id}
                                href={`/marketplace/kits/${kit.id}`}
                                className="group rounded-[22px] border border-border overflow-hidden bg-white dark:bg-card transition-all hover:-translate-y-1 hover:shadow-lg flex flex-col"
                            >
                                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                                    {thumb ? (
                                        <img
                                            src={thumb}
                                            alt={title}
                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-3xl bg-muted">
                                            🎁
                                        </div>
                                    )}
                                    <span
                                        className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                                        style={{
                                            background: "rgba(255,255,255,0.92)",
                                            color: "var(--cb-purple)",
                                        }}
                                    >
                                        {TIER_LABEL[kit.tier]}
                                    </span>
                                </div>

                                <div className="p-4 flex flex-col gap-2 flex-1 justify-between">
                                    <div>
                                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-2 bg-primary/10 text-muted-foreground">
                                            Sold by {kit.seller.displayName} · {kit.seller.city}
                                        </div>
                                        <h3
                                            className="text-lg font-bold leading-snug line-clamp-2 text-foreground"
                                            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                        >
                                            {title}
                                        </h3>
                                    </div>

                                    <div className="flex items-baseline justify-between pt-2 border-t border-border">
                                        <div>
                                            <span className="text-lg font-bold text-foreground">
                                                ${Number(kit.price30Day)}
                                            </span>
                                            <span className="text-xs ml-1 text-muted-foreground">
                                                / 30 days
                                            </span>
                                        </div>
                                        <span className="text-xs font-semibold text-primary">
                                            View kit →
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
