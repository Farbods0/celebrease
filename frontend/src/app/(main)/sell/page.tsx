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

    const commissionPct = Math.round(((config?.fees?.sellerCommissionPct ?? 0.1) * 100));
    const maxShipping = config?.fees?.maxShippingFee ?? 35;
    const applicationsOpen = config?.applicationsOpen ?? true;

    return (
        <div className="cb">
            {/* Hero */}
            <section className="cb-hero" style={{ padding: "64px 24px" }}>
                <div className="max-w-[1100px] mx-auto text-center space-y-6">
                    <span className="cb-hero-eyebrow mx-auto">
                        <span className="dot" />
                        CeleBrease Marketplace
                    </span>
                    <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight">
                        Turn your holiday décor into <span className="gradient-text">seasonal income</span>
                    </h1>
                    <p className="text-lg max-w-2xl mx-auto" style={{ color: "var(--cb-ink-muted)" }}>
                        Have holiday décor sitting in storage 11 months a year, or run a local styling shop? Whether you&apos;re an individual homeowner or a pro, list your kits on CeleBrease and earn on every celebration.
                    </p>
                    <div className="flex flex-wrap justify-center gap-4 pt-2">
                        {sellerMe ? (
                            <Link href="/sell/dashboard" className="btn-primary">
                                Go to Seller Dashboard →
                            </Link>
                        ) : applicationsOpen ? (
                            <Link href="/sell/apply" className="btn-primary">
                                Apply to Become a Seller →
                            </Link>
                        ) : (
                            <span className="px-6 py-3 rounded-full bg-muted text-muted-foreground font-semibold">
                                Seller applications are currently paused
                            </span>
                        )}
                        <a href="#pricing-guidelines" className="btn-secondary">
                            View Pricing &amp; Fees
                        </a>
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="max-w-[1200px] mx-auto px-6 py-16">
                <div className="text-center max-w-xl mx-auto mb-12 space-y-2">
                    <span className="eyebrow">How It Works</span>
                    <h2 className="text-3xl sm:text-4xl font-bold">Start renting in four simple steps</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[
                        { step: "01", title: "Apply in Minutes", desc: "Individuals and businesses are both welcome. Tell us your city and what décor you have." },
                        { step: "02", title: "List Your Kits", desc: "Upload photos, list included items, and set 30/60-day prices within our tier matrix." },
                        { step: "03", title: "Ship or Deliver", desc: "Offer seller shipping, local pickup, or local delivery. Customers pay shipping." },
                        { step: "04", title: "Get Paid via Stripe", desc: "Receive automatic payouts directly to your bank account after delivery & inspection." },
                    ].map((item) => (
                        <div
                            key={item.step}
                            className="rounded-[22px] border p-6 bg-white dark:bg-card space-y-3"
                            style={{ borderColor: "var(--cb-line)" }}
                        >
                            <div
                                className="inline-flex items-center justify-center size-10 rounded-full text-sm font-bold"
                                style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                            >
                                {item.step}
                            </div>
                            <h3 className="text-xl font-bold">{item.title}</h3>
                            <p className="text-sm leading-relaxed" style={{ color: "var(--cb-ink-muted)" }}>
                                {item.desc}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Fee Transparency & Regions */}
            <section className="max-w-[1200px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="rounded-[24px] border p-8 bg-white dark:bg-card space-y-5" style={{ borderColor: "var(--cb-line)" }}>
                    <span className="eyebrow">Transparent Fees</span>
                    <h2 className="text-2xl sm:text-3xl font-bold">Simple, predictable earnings</h2>
                    <div className="space-y-4 text-sm" style={{ color: "var(--cb-ink-muted)" }}>
                        <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: "var(--cb-line)" }}>
                            <span className="font-semibold text-foreground">Seller Commission</span>
                            <span className="text-lg font-bold" style={{ color: "var(--cb-purple)" }}>{commissionPct}% of rental</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: "var(--cb-line)" }}>
                            <span className="font-semibold text-foreground">Commission on Deposits &amp; Shipping</span>
                            <span className="text-lg font-bold text-emerald-600">0% (100% yours)</span>
                        </div>
                        <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: "var(--cb-line)" }}>
                            <span className="font-semibold text-foreground">Shipping Policy</span>
                            <span className="font-semibold text-foreground">Customers pay shipping (up to ${maxShipping})</span>
                        </div>
                        <p className="text-xs leading-relaxed">
                            Sellers ship orders themselves and receive 100% of the shipping or local delivery fee charged to the customer.
                        </p>
                    </div>
                </div>

                <div className="rounded-[24px] border p-8 bg-white dark:bg-card space-y-5" style={{ borderColor: "var(--cb-line)" }}>
                    <div className="flex items-center justify-between gap-2">
                        <span className="eyebrow">Service Areas</span>
                        <span
                            className="text-xs font-bold uppercase px-3 py-1 rounded-full"
                            style={{ background: "var(--cb-gradient-soft)", color: "var(--cb-purple)" }}
                        >
                            {config?.scope === "NATIONWIDE" ? "Nationwide Shipping" : "Local Regions"}
                        </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold">Regions currently served</h2>
                    <p className="text-sm" style={{ color: "var(--cb-ink-muted)" }}>
                        {config?.scope === "NATIONWIDE"
                            ? "Shipping kits are bookable nationwide. Local pickup and local delivery are available within our active regions below."
                            : "In our local-first launch, sellers and customers must be located within one of our active regions:"}
                    </p>
                    <div className="space-y-3">
                        {(config?.regions ?? []).map((r) => (
                            <div
                                key={r.name}
                                className="rounded-2xl p-4 border bg-muted/30 flex flex-col gap-1"
                                style={{ borderColor: "var(--cb-line)" }}
                            >
                                <div className="font-bold text-base">{r.name}</div>
                                <div className="text-xs text-muted-foreground">
                                    ZIP prefixes: {r.zipPrefixes.join(", ")}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Pricing Guidelines */}
            <section id="pricing-guidelines" className="max-w-[1200px] mx-auto px-6 py-16">
                <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
                    <span className="eyebrow">Pricing Matrix</span>
                    <h2 className="text-3xl font-bold">Tier pricing guidelines</h2>
                    <p className="text-sm" style={{ color: "var(--cb-ink-muted)" }}>
                        All listings fall within our standardized tier ranges to keep pricing fair and transparent for customers.
                    </p>
                </div>

                <div className="rounded-[24px] border overflow-hidden bg-white dark:bg-card" style={{ borderColor: "var(--cb-line)" }}>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="border-b bg-muted/40" style={{ borderColor: "var(--cb-line)" }}>
                                    <th className="p-4 font-bold">Tier</th>
                                    <th className="p-4 font-bold">30-Day Rental</th>
                                    <th className="p-4 font-bold">60-Day Rental</th>
                                    <th className="p-4 font-bold">Refundable Deposit</th>
                                    <th className="p-4 font-bold">Max Local Delivery Fee</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(config?.pricingBands ?? []).map((band) => (
                                    <tr key={band.tier} className="border-b last:border-b-0" style={{ borderColor: "var(--cb-line)" }}>
                                        <td className="p-4 font-bold" style={{ color: "var(--cb-purple)" }}>{TIER_LABEL[band.tier]}</td>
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
