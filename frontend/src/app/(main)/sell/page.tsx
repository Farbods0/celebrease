"use client";

import { MarketplaceGate } from "@/components/marketplace/marketplace-gate";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { getSellerMe, KitTier } from "@/lib/api";
import { auth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

const TIER_LABEL: Record<KitTier, string> = {
    STARTER: "Starter",
    PREMIUM: "Premium",
    ULTIMATE: "Ultimate",
};

function SellLandingContent() {
    const { config } = useMarketplaceConfig();
    const { data: session } = auth.useSession();

    const { data: sellerMe } = useQuery({
        queryKey: ["seller", "me"],
        queryFn: getSellerMe,
        enabled: !!session?.user,
        retry: false,
    });

    const commissionPct = Math.round((config?.fees?.sellerCommissionPct ?? 0.1) * 100);
    const keepPct = 100 - commissionPct;
    const maxShipping = config?.fees?.maxShippingFee ?? 35;
    const applicationsOpen = config?.applicationsOpen ?? true;

    return (
        <div className="cb dark:bg-background dark:text-foreground">
            {/* Hero */}
            <section className="cb-hero" style={{ padding: "64px 24px" }}>
                <div className="max-w-[1100px] mx-auto text-center space-y-6">
                    <span className="cb-hero-eyebrow mx-auto">
                        <span className="dot" />
                        Founding Sellers · $0 Listing &amp; Monthly Fees
                    </span>
                    <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight dark:text-foreground">
                        Your holiday décor sits in boxes 11 months a year.{" "}
                        <span className="gradient-text">Let it pay you back.</span>
                    </h1>
                    <p className="text-lg max-w-2xl mx-auto text-muted-foreground">
                        Rent out your curated Christmas, Halloween, Thanksgiving, or party setups to neighbors and local hosts—and keep{" "}
                        <strong className="text-foreground">{keepPct}% of every rental</strong> plus 100% of shipping or delivery fees.
                    </p>
                    <div className="flex flex-wrap justify-center gap-4 pt-2">
                        {sellerMe ? (
                            <Link href="/sell/dashboard" className="btn-primary">
                                Go to Seller Dashboard →
                            </Link>
                        ) : applicationsOpen ? (
                            <Link href="/sell/apply" className="btn-primary">
                                Apply as a Founding Seller →
                            </Link>
                        ) : (
                            <span className="px-6 py-3 rounded-full bg-muted text-muted-foreground font-semibold">
                                Seller applications are currently paused
                            </span>
                        )}
                        <a href="#earnings" className="btn-secondary">
                            See What You Can Earn
                        </a>
                    </div>
                    <div className="flex flex-wrap justify-center gap-6 pt-3 text-xs sm:text-sm font-medium text-muted-foreground">
                        <span>✓ Individuals &amp; Businesses Welcome</span>
                        <span>✓ Local Pickup, Delivery or Shipping</span>
                        <span>✓ Protected by Security Deposits</span>
                    </div>
                </div>
            </section>

            {/* Who It's For */}
            <section className="max-w-[1200px] mx-auto px-6 py-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="rounded-[24px] border border-border p-8 bg-white dark:bg-card space-y-3">
                        <span className="eyebrow">For Everyday Homeowners</span>
                        <h2 className="text-2xl font-bold dark:text-foreground">Make your stored décor pay for itself</h2>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            Have a great Christmas mantle set, Halloween porch setup, or dinner-party tablescape? Pack it into a kit, offer local pickup in your neighborhood, and earn every season without lifting a finger on marketing.
                        </p>
                    </div>
                    <div className="rounded-[24px] border border-border p-8 bg-white dark:bg-card space-y-3">
                        <span className="eyebrow">For Event Stylists &amp; Party Shops</span>
                        <h2 className="text-2xl font-bold dark:text-foreground">Monetize idle warehouse inventory</h2>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            Fill off-peak weeks and reach ready-to-book hosts in your metro area. You control stock counts, fulfillment options, and delivery radius—with zero upfront subscription or listing cost.
                        </p>
                    </div>
                </div>
            </section>

            {/* Concrete Earnings Snapshot */}
            <section id="earnings" className="max-w-[1200px] mx-auto px-6 py-10">
                <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
                    <span className="eyebrow">Real Earnings Math</span>
                    <h2 className="text-3xl sm:text-4xl font-bold dark:text-foreground">What a single kit earns you</h2>
                    <p className="text-sm text-muted-foreground">
                        Example 30-day take-home after the {commissionPct}% platform fee (plus 100% of any shipping or delivery fee you set).
                    </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {[
                        {
                            tier: "Starter Kit",
                            example: "Porch & Mantle Set",
                            rental: 85,
                            deposit: 40,
                            takeHome: (85 * (1 - commissionPct / 100)).toFixed(2),
                        },
                        {
                            tier: "Premium Kit",
                            example: "Full Tablescape + Tree/Garland",
                            rental: 150,
                            deposit: 75,
                            takeHome: (150 * (1 - commissionPct / 100)).toFixed(2),
                            highlight: true,
                        },
                        {
                            tier: "Ultimate Kit",
                            example: "Whole-Room Event Package",
                            rental: 240,
                            deposit: 120,
                            takeHome: (240 * (1 - commissionPct / 100)).toFixed(2),
                        },
                    ].map((card) => (
                        <div
                            key={card.tier}
                            className="rounded-[24px] border p-7 bg-white dark:bg-card space-y-3"
                            style={{
                                borderColor: card.highlight ? "var(--cb-purple)" : "var(--cb-line)",
                                boxShadow: card.highlight ? "var(--cb-shadow-sm)" : undefined,
                            }}
                        >
                            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--cb-purple)" }}>
                                {card.tier}
                            </div>
                            <div className="text-lg font-bold">{card.example}</div>
                            <div className="text-3xl font-extrabold">
                                ${card.takeHome}
                                <span className="text-sm font-medium text-muted-foreground"> / 30-day rental</span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Listed at ${card.rental} · ${card.deposit} buyer security deposit held for protection
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* How It Works */}
            <section className="max-w-[1200px] mx-auto px-6 py-12">
                <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
                    <span className="eyebrow">How It Works</span>
                    <h2 className="text-3xl sm:text-4xl font-bold dark:text-foreground">From closet to paid booking in 4 steps</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[
                        { step: "01", title: "Apply in Minutes", desc: "Individuals and businesses are both welcome. Tell us your city and what décor you have—then draft kits right away while we review." },
                        { step: "02", title: "List Your Kits", desc: "Snap real photos, list what's included, and set 30/60-day prices inside our fair tier bands." },
                        { step: "03", title: "Pickup, Deliver or Ship", desc: "Choose local pickup, local delivery, or shipping. Customers pay the shipping or delivery fee." },
                        { step: "04", title: "Inspect & Get Paid", desc: "Confirm items came back in good shape and receive automatic Stripe payouts to your bank." },
                    ].map((item) => (
                        <div
                            key={item.step}
                            className="rounded-[22px] border border-border p-6 bg-white dark:bg-card space-y-3"
                        >
                            <div
                                className="inline-flex items-center justify-center size-10 rounded-full text-sm font-bold"
                                style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                            >
                                {item.step}
                            </div>
                            <h3 className="text-xl font-bold dark:text-foreground">{item.title}</h3>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {item.desc}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Fee Transparency & Protection + Regions */}
            <section className="max-w-[1200px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="rounded-[24px] border border-border p-8 bg-white dark:bg-card space-y-5">
                    <span className="eyebrow">Fees &amp; Protection</span>
                    <h2 className="text-2xl sm:text-3xl font-bold dark:text-foreground">Built so you never lose money</h2>
                    <div className="space-y-4 text-sm text-muted-foreground">
                        <div className="flex justify-between items-center py-3 border-b border-border">
                            <span className="font-semibold text-foreground">Listing &amp; Monthly Fees</span>
                            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">$0</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b border-border">
                            <span className="font-semibold text-foreground">Seller Commission</span>
                            <span className="text-lg font-bold text-primary">{commissionPct}% of rental</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b border-border">
                            <span className="font-semibold text-foreground">Deposits &amp; Shipping Fees</span>
                            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">0% fee (100% yours)</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b border-border">
                            <span className="font-semibold text-foreground">Damage Protection</span>
                            <span className="font-semibold text-foreground">Buyer security deposit ($30–$150)</span>
                        </div>
                        <p className="text-xs leading-relaxed">
                            Customers pay shipping (up to ${maxShipping}) or your local delivery fee. When a kit returns, you inspect it before releasing the buyer&apos;s deposit.
                        </p>
                    </div>
                </div>

                <div className="rounded-[24px] border border-border p-8 bg-white dark:bg-card space-y-5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="eyebrow">Service Areas</span>
                        <span
                            className="text-xs font-bold uppercase px-3 py-1 rounded-full"
                            style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                        >
                            {config?.scope === "NATIONWIDE" ? "Nationwide Shipping" : "Local Regions"}
                        </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold dark:text-foreground">Regions currently served</h2>
                    <p className="text-sm text-muted-foreground">
                        {config?.scope === "NATIONWIDE"
                            ? "Shipping kits are bookable nationwide. Local pickup and local delivery are available within our active regions below."
                            : "In our local-first launch, sellers and customers must be located within one of our active regions:"}
                    </p>
                    <div className="space-y-3">
                        {(config?.regions ?? []).length === 0 ? (
                            <div className="rounded-2xl p-4 border border-border bg-muted/30 text-sm text-muted-foreground">
                                Active regional ZIP areas are updated dynamically. Apply to get notified when your metro opens.
                            </div>
                        ) : (
                            (config?.regions ?? []).map((r) => (
                                <div
                                    key={r.name}
                                    className="rounded-2xl p-4 border border-border bg-muted/30 flex flex-col gap-1"
                                >
                                    <div className="font-bold text-base dark:text-foreground">{r.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                        ZIP prefixes: {r.zipPrefixes.join(", ")}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </section>

            {/* Pricing Guidelines */}
            <section id="pricing-guidelines" className="max-w-[1200px] mx-auto px-6 py-16">
                <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
                    <span className="eyebrow">Pricing Matrix</span>
                    <h2 className="text-3xl font-bold dark:text-foreground">Tier pricing guidelines</h2>
                    <p className="text-sm text-muted-foreground">
                        All listings fall within our standardized tier ranges to keep pricing fair and transparent for customers.
                    </p>
                </div>

                <div className="rounded-[24px] border border-border overflow-hidden bg-white dark:bg-card">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="border-b border-border bg-muted/40">
                                    <th className="p-4 font-bold">Tier</th>
                                    <th className="p-4 font-bold">30-Day Rental</th>
                                    <th className="p-4 font-bold">60-Day Rental</th>
                                    <th className="p-4 font-bold">Refundable Deposit</th>
                                    <th className="p-4 font-bold">Max Local Delivery Fee</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(config?.pricingBands ?? []).map((band) => (
                                    <tr key={band.tier} className="border-b border-border last:border-b-0">
                                        <td className="p-4 font-bold text-primary">{TIER_LABEL[band.tier]}</td>
                                        <td className="p-4">${Number(band.min30)} – ${Number(band.max30)}</td>
                                        <td className="p-4">${Number(band.min60)} – ${Number(band.max60)}</td>
                                        <td className="p-4">${Number(band.minDeposit)} – ${Number(band.maxDeposit)}</td>
                                        <td className="p-4">Up to ${Number(band.maxLocalDeliveryFee)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="mt-10 text-center">
                    {sellerMe ? (
                        <Link href="/sell/dashboard" className="btn-primary">
                            Go to Seller Dashboard →
                        </Link>
                    ) : applicationsOpen ? (
                        <Link href="/sell/apply" className="btn-primary">
                            Apply to Become a Founding Seller →
                        </Link>
                    ) : null}
                </div>
            </section>
        </div>
    );
}

export default function SellLandingPage() {
    return (
        <MarketplaceGate>
            <SellLandingContent />
        </MarketplaceGate>
    );
}
