"use client";

import { Spinner } from "@/components/ui/spinner";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import {
    getSellerStorefront,
    KitTier,
    MarketplaceConfig,
    MarketplaceKit,
    MarketplaceSellerSummary,
} from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

const TIER_LABEL: Record<KitTier, string> = {
    STARTER: "Starter",
    PREMIUM: "Premium",
    ULTIMATE: "Ultimate",
};

export type SellerStorefrontData = {
    seller: MarketplaceSellerSummary & { createdAt?: string };
    kits: MarketplaceKit[];
};

export function ShopClient({
    slug,
    initialConfig,
    initialData,
}: {
    slug: string;
    initialConfig: MarketplaceConfig | null;
    initialData: SellerStorefrontData | null;
}) {
    const { config: clientConfig, enabled: clientEnabled } = useMarketplaceConfig();
    const enabled = clientConfig ? clientEnabled : initialConfig?.enabled === true;

    const { data, isLoading, isError } = useQuery({
        queryKey: ["marketplace", "seller", slug],
        queryFn: () => getSellerStorefront(slug),
        initialData: initialData ?? undefined,
        staleTime: 30 * 1000,
        enabled: !!slug && enabled,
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

    if (isLoading && !data) {
        return (
            <div className="flex-1 flex justify-center items-center py-28">
                <Spinner className="size-10 stroke-primary" />
            </div>
        );
    }

    if (isError || !data?.seller) {
        return (
            <div className="cb">
                <section style={{ maxWidth: "var(--cb-max)", margin: "0 auto", padding: "80px 24px" }}>
                    <div className="rounded-2xl border p-8 bg-destructive/5 space-y-4">
                        <h1 className="text-2xl font-bold">Shop Not Found</h1>
                        <p className="text-muted-foreground">We couldn&apos;t find this seller storefront.</p>
                        <Link href="/shop-kits" className="btn-primary">Browse Holiday Kits</Link>
                    </div>
                </section>
            </div>
        );
    }

    const { seller, kits } = data;

    return (
        <div className="cb">
            <section style={{ maxWidth: "var(--cb-max)", margin: "0 auto", padding: "48px 24px 80px" }}>
                {/* Seller Header */}
                <div
                    className="rounded-[24px] border p-6 sm:p-8 mb-10 flex flex-col sm:flex-row items-start sm:items-center gap-6 bg-white dark:bg-card"
                    style={{ borderColor: "var(--cb-line)" }}
                >
                    <div
                        className="size-20 rounded-full flex items-center justify-center text-3xl font-bold shrink-0 overflow-hidden"
                        style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                    >
                        {seller.logo ? (
                            <img src={resolveImageUrl(seller.logo)} alt={seller.displayName} className="w-full h-full object-cover" />
                        ) : (
                            seller.displayName.charAt(0).toUpperCase()
                        )}
                    </div>
                    <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full"
                                style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                            >
                                {seller.type === "BUSINESS" ? "Verified Business" : "Local Creator"}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground">
                                {seller.city}{seller.state ? `, ${seller.state}` : ""}
                            </span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-bold">{seller.displayName}</h1>
                        {seller.bio && (
                            <p className="text-base max-w-2xl" style={{ color: "var(--cb-ink-muted)" }}>
                                {seller.bio}
                            </p>
                        )}
                    </div>
                </div>

                {/* Approved Listings Grid */}
                <div className="space-y-5">
                    <h2 className="text-2xl font-bold">Available Décor Kits ({kits.length})</h2>
                    {kits.length === 0 ? (
                        <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
                            This seller doesn&apos;t have any active kits listed right now.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {kits.map((kit) => {
                                const thumb = resolveImageUrl(kit.images?.[0]);
                                const title = kit.title || `${kit.holiday?.name ?? "Holiday"} ${TIER_LABEL[kit.tier]} Kit`;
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
                                                <div className="w-full h-full flex items-center justify-center text-4xl" style={{ background: "var(--cb-lavender)" }}>
                                                    🎁
                                                </div>
                                            )}
                                            <span
                                                className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
                                                style={{ background: "rgba(255,255,255,0.92)", color: "var(--cb-purple)" }}
                                            >
                                                {TIER_LABEL[kit.tier]}
                                            </span>
                                        </div>
                                        <div className="p-4 flex flex-col gap-2 flex-1 justify-between">
                                            <div>
                                                {kit.holiday?.name && (
                                                    <div className="text-xs font-semibold text-muted-foreground mb-1">
                                                        {kit.holiday.name}
                                                    </div>
                                                )}
                                                <h3 className="text-lg font-bold line-clamp-2">{title}</h3>
                                            </div>
                                            <div className="flex items-baseline justify-between pt-2 border-t" style={{ borderColor: "var(--cb-line)" }}>
                                                <div>
                                                    <span className="text-lg font-bold">${Number(kit.price30Day)}</span>
                                                    <span className="text-xs ml-1 text-muted-foreground">/ 30 days</span>
                                                </div>
                                                <span className="text-xs font-semibold" style={{ color: "var(--cb-purple)" }}>
                                                    Book kit →
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
