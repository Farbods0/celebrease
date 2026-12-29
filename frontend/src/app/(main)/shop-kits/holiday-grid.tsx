"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { baseURL, getHolidays, type ApiHoliday, type HolidayCategory } from "@/lib/api";
import { auth } from "@/lib/auth";
import { useLovesStore } from "@/lib/loves-store";
import { toNumber, slugify } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { CatalogFilter, type SortValue } from "./catalog-filter";

const CATEGORY_LABEL: Record<HolidayCategory, string> = {
    TRADITIONAL: "Traditional",
    CULTURAL: "Cultural",
    EVENT_BASED: "Event-Based",
};

const CATEGORY_CLS: Record<HolidayCategory, string> = {
    TRADITIONAL: "",
    CULTURAL: "cultural",
    EVENT_BASED: "event",
};

function HolidayGridContent({
    initialData,
    sellerCountsByHoliday = {},
}: {
    initialData?: any;
    sellerCountsByHoliday?: Record<string, number>;
}) {
    const searchParams = useSearchParams();
    const { enabled: marketplaceEnabled } = useMarketplaceConfig();

    const [category, setCategory] = useState(searchParams.get("category") || "");
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [sort, setSort] = useState<SortValue>((searchParams.get("sort") as SortValue) || "popular");
    const [onlyWithSellers, setOnlyWithSellers] = useState(false);

    useEffect(() => {
        setCategory(searchParams.get("category") || "");
        setSearchQuery(searchParams.get("search") || "");
        setSort((searchParams.get("sort") as SortValue) || "popular");
    }, [searchParams]);

    const hasAnySellerKits = marketplaceEnabled && Object.keys(sellerCountsByHoliday).length > 0;

    const { data, isLoading, isError } = useQuery({
        queryKey: ["holidays"],
        queryFn: () => getHolidays(),
        initialData: initialData,
        staleTime: 1000 * 60 * 5,
    });

    const allHolidays: ApiHoliday[] = useMemo(() => data?.items ?? [], [data]);

    const filtered = useMemo(() => {
        const normalizedQuery = searchQuery.trim().toLowerCase();
        let list = allHolidays.filter((h) => {
            if (category !== "" && h.category !== category) return false;
            if (normalizedQuery && !h.name.toLowerCase().includes(normalizedQuery)) return false;
            if (onlyWithSellers && !(sellerCountsByHoliday[h.id] > 0)) return false;
            return true;
        });

        if (sort === "az") {
            list = [...list].sort((a, b) => a.name.localeCompare(b.name));
        } else if (sort === "price-asc") {
            list = [...list].sort((a, b) => {
                const pa = lowestPrice(a.kits) ?? Infinity;
                const pb = lowestPrice(b.kits) ?? Infinity;
                return pa - pb;
            });
        } else if (sort === "price-desc") {
            list = [...list].sort((a, b) => {
                const pa = lowestPrice(a.kits) ?? -Infinity;
                const pb = lowestPrice(b.kits) ?? -Infinity;
                return pb - pa;
            });
        }

        return list;
    }, [allHolidays, category, searchQuery, sort, onlyWithSellers, sellerCountsByHoliday]);

    // Pass the local state and setters to CatalogFilter
    return (
        <>
            <CatalogFilter
                category={category as HolidayCategory | ""}
                setCategory={setCategory}
                search={searchQuery}
                setSearchQuery={setSearchQuery}
                sort={sort}
                setSort={setSort}
                visibleCount={filtered.length}
            />

            <section
                className="catalog-section"
                style={{ padding: "clamp(40px,5vw,56px) 24px clamp(72px,8vw,96px)" }}
                aria-label="Holiday catalog"
            >
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }}>
                    {hasAnySellerKits && (
                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 12,
                                marginBottom: 24,
                            }}
                        >
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Filter by kit source">
                                <button
                                    type="button"
                                    onClick={() => setOnlyWithSellers(false)}
                                    style={{
                                        padding: "7px 14px",
                                        borderRadius: "var(--cb-r-pill)",
                                        border: !onlyWithSellers ? "1px solid var(--cb-purple)" : "1px solid var(--cb-line)",
                                        background: !onlyWithSellers ? "var(--cb-gradient-soft)" : "#fff",
                                        color: !onlyWithSellers ? "var(--cb-purple)" : "var(--cb-ink-muted)",
                                        fontWeight: 600,
                                        fontSize: 13,
                                        cursor: "pointer",
                                    }}
                                >
                                    All Holidays
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOnlyWithSellers(true)}
                                    style={{
                                        padding: "7px 14px",
                                        borderRadius: "var(--cb-r-pill)",
                                        border: onlyWithSellers ? "1px solid var(--cb-purple)" : "1px solid var(--cb-line)",
                                        background: onlyWithSellers ? "var(--cb-gradient-soft)" : "#fff",
                                        color: onlyWithSellers ? "var(--cb-purple)" : "var(--cb-ink-muted)",
                                        fontWeight: 600,
                                        fontSize: 13,
                                        cursor: "pointer",
                                    }}
                                >
                                    ✦ Includes Local Seller Kits
                                </button>
                            </div>
                            <Link
                                href="/marketplace"
                                style={{ fontSize: 13, fontWeight: 600, color: "var(--cb-purple)", textDecoration: "none" }}
                            >
                                Browse all local seller kits →
                            </Link>
                        </div>
                    )}
                    {isLoading ? (
                        <div className="catalog-skeleton-grid grid grid-cols-1 min-[376px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 lg:gap-6">
                            {[...Array(8)].map((_, i) => (
                                <Skeleton key={i} className="rounded-[22px]" style={{ aspectRatio: "4/5" }} />
                            ))}
                        </div>
                    ) : isError ? (
                        <p style={{ textAlign: "center", color: "#ef4444", padding: "64px 0" }}>
                            Something went wrong. Please try again later.
                        </p>
                    ) : filtered.length === 0 ? (
                        <div
                            style={{ textAlign: "center", padding: "72px 24px" }}
                            role="status"
                            aria-live="polite"
                        >
                            <h3
                                style={{
                                    fontFamily: "'Playfair Display', Georgia, serif",
                                    fontSize: "1.6rem",
                                    marginBottom: "12px",
                                    color: "var(--cb-ink)",
                                }}
                            >
                                No holidays found
                            </h3>
                            <p style={{ color: "var(--cb-ink-muted)", fontSize: "16px" }}>
                                Try a different search term or category filter.
                            </p>
                        </div>
                    ) : (
                        <div className="cb-catalog-grid grid grid-cols-1 min-[376px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 lg:gap-6">
                            {filtered.map((holiday, i) => (
                                <CatalogCard
                                    key={holiday.id}
                                    holiday={holiday}
                                    index={i}
                                    sellerCount={marketplaceEnabled ? sellerCountsByHoliday[holiday.id] ?? 0 : 0}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </>
    );
}

function CatalogGridSkeleton() {
    return (
        <>
            <div className="cb-filter-bar">
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }} className="flex flex-wrap items-center gap-[14px]">
                    <div className="flex gap-2 w-full sm:w-auto sm:flex-1">
                        <Skeleton className="h-[34px] w-20 rounded-full" />
                        <Skeleton className="h-[34px] w-24 rounded-full" />
                        <Skeleton className="h-[34px] w-20 rounded-full" />
                    </div>
                    <div className="cb-filter-controls flex items-center gap-3 flex-wrap">
                        <Skeleton className="h-[40px] w-[220px] flex-1 min-w-[160px] rounded-full" />
                        <Skeleton className="h-[40px] w-[140px] flex-1 min-w-[140px] rounded-full" />
                    </div>
                </div>
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto", paddingTop: "10px" }}>
                    <Skeleton className="h-4 w-36" />
                </div>
            </div>
            <section
                className="catalog-section"
                style={{ padding: "clamp(40px,5vw,56px) 24px clamp(72px,8vw,96px)" }}
            >
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }}>
                    <div className="catalog-skeleton-grid grid grid-cols-1 min-[376px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 lg:gap-6">
                        {[...Array(12)].map((_, i) => (
                            <Skeleton key={i} className="rounded-[22px]" style={{ aspectRatio: "4/5" }} />
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
}

export function HolidayGrid({
    initialData,
    sellerCountsByHoliday,
}: {
    initialData?: any;
    sellerCountsByHoliday?: Record<string, number>;
}) {
    return (
        <Suspense fallback={<CatalogGridSkeleton />}>
            <HolidayGridContent initialData={initialData} sellerCountsByHoliday={sellerCountsByHoliday} />
        </Suspense>
    );
}

function lowestPrice(kits: ApiHoliday["kits"]): number | null {
    if (!kits || kits.length === 0) return null;
    return kits.reduce<number | null>((min, k) => {
        const p = toNumber(k.price30Day);
        if (p === null) return min;
        return min === null ? p : Math.min(min, p);
    }, null);
}

function CatalogCard({
    holiday,
    index,
    sellerCount = 0,
}: {
    holiday: ApiHoliday;
    index?: number;
    sellerCount?: number;
}) {
    const { data: session } = auth.useSession();
    const router = useRouter();
    const loved = useLovesStore((s) => s.loved.has(holiday.id));
    const toggle = useLovesStore((s) => s.toggle);

    const onToggleLove = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!session?.user) {
            router.push("/signin");
            return;
        }
        toggle(holiday.id);
    };

    const price = lowestPrice(holiday.kits);
    const catCls = CATEGORY_CLS[holiday.category];
    const catLabel = CATEGORY_LABEL[holiday.category];

    return (
        <Link href={`/shop-kits/${slugify(holiday.name)}`} prefetch={true} className="cb-holiday-card">
            <Image
                src={holiday.image?.includes("/uploads/") ? holiday.image.substring(holiday.image.indexOf("/uploads/")) : holiday.image?.startsWith("http") ? holiday.image : holiday.image?.startsWith("/") ? holiday.image : `/${holiday.image}`}
                alt={`${holiday.name}, holiday décor kit`}
                fill style={{ objectFit: "cover" }}
                sizes="(max-width: 720px) 100vw, (max-width: 980px) 33vw, 25vw"
                priority={typeof index === 'number' && index < 4}
            />
            <div className="scrim" />
            <span className={`cb-cat-badge${catCls ? ` ${catCls}` : ""}`}>{catLabel}</span>
            <button
                type="button"
                className="cb-heart-btn"
                aria-label={loved ? `Saved ${holiday.name} to wishlist` : `Save ${holiday.name} to wishlist`}
                onClick={onToggleLove}
                style={{ color: loved ? "#DC0075" : undefined }}
            >
                {loved ? "♥" : "♡"}
            </button>
            <div className="meta">
                <div className="name">{holiday.name}</div>
                <div className="price" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <span>{price !== null ? `From $${price.toFixed(0)} · 30 day rental` : "Coming soon"}</span>
                    {sellerCount > 0 && (
                        <span
                            style={{
                                fontSize: 11,
                                fontWeight: 700,
                                background: "rgba(255,255,255,0.92)",
                                color: "#6D28D9",
                                padding: "2px 8px",
                                borderRadius: 999,
                            }}
                        >
                            +{sellerCount} local {sellerCount === 1 ? "kit" : "kits"}
                        </span>
                    )}
                </div>
            </div>
        </Link>
    );
}
