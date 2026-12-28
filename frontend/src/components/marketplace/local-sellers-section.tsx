"use client";

import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { getMarketplaceKits, KitTier } from "@/lib/api";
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
}: {
    holidayId: string;
    holidayName: string;
}) {
    const { config, enabled } = useMarketplaceConfig();

    const { data, isLoading } = useQuery({
        queryKey: ["marketplace", "kits", { holidayId }],
        queryFn: () => getMarketplaceKits({ holidayId }),
        enabled,
    });

    if (!enabled) return null;

    const kits = data?.items ?? [];
    if (!isLoading && kits.length === 0) return null;

    const regionLabel =
        config?.scope === "LOCAL" && config.regions?.length
            ? config.regions.map((r) => r.name).join(" & ")
            : null;

    return (
        <section
            aria-labelledby="local-sellers-heading"
            style={{
                marginTop: 48,
                marginBottom: 48,
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    flexWrap: "wrap",
                    gap: 12,
                    marginBottom: 20,
                }}
            >
                <div>
                    <span className="eyebrow">Community Marketplace</span>
                    <h2
                        id="local-sellers-heading"
                        style={{
                            fontSize: "clamp(1.5rem, 2.8vw, 2.1rem)",
                            marginTop: 4,
                        }}
                    >
                        From Local Sellers
                    </h2>
                    {regionLabel && (
                        <p
                            style={{
                                fontSize: 13.5,
                                color: "var(--cb-ink-muted)",
                                marginTop: 4,
                            }}
                        >
                            Currently available in {regionLabel}
                        </p>
                    )}
                </div>
                <Link
                    href="/sell"
                    style={{
                        color: "var(--cb-purple)",
                        fontSize: 14,
                        fontWeight: 600,
                    }}
                >
                    List your {holidayName} kit →
                </Link>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="h-72 rounded-2xl animate-pulse"
                            style={{ background: "var(--cb-lavender)" }}
                        />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {kits.map((kit) => {
                        const thumb = resolveImageUrl(kit.images?.[0]);
                        const title = kit.title || `${holidayName} ${TIER_LABEL[kit.tier]} Kit`;
                        return (
                            <Link
                                key={kit.id}
                                href={`/marketplace/kits/${kit.id}`}
                                className="group rounded-[22px] border overflow-hidden bg-white dark:bg-card transition-all hover:-translate-y-1 hover:shadow-lg flex flex-col"
                                style={{ borderColor: "var(--cb-line)" }}
                            >
                                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                                    {thumb ? (
                                        <img
                                            src={thumb}
                                            alt={title}
                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div
                                            className="w-full h-full flex items-center justify-center text-3xl"
                                            style={{ background: "var(--cb-lavender)" }}
                                        >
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
                                        <div
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full mb-2"
                                            style={{
                                                background: "var(--cb-lavender)",
                                                color: "var(--cb-ink-muted)",
                                            }}
                                        >
                                            Sold by {kit.seller.displayName} · {kit.seller.city}
                                        </div>
                                        <h3
                                            className="text-lg font-bold leading-snug line-clamp-2"
                                            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                        >
                                            {title}
                                        </h3>
                                    </div>

                                    <div className="flex items-baseline justify-between pt-2 border-t" style={{ borderColor: "var(--cb-line)" }}>
                                        <div>
                                            <span className="text-lg font-bold" style={{ color: "var(--cb-ink)" }}>
                                                ${Number(kit.price30Day)}
                                            </span>
                                            <span className="text-xs ml-1" style={{ color: "var(--cb-ink-muted)" }}>
                                                / 30 days
                                            </span>
                                        </div>
                                        <span className="text-xs font-semibold" style={{ color: "var(--cb-purple)" }}>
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
