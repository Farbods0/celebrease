"use client";

import { Spinner } from "@/components/ui/spinner";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import Link from "next/link";

export function MarketplaceGate({ children }: { children: React.ReactNode }) {
    const { enabled, isLoading } = useMarketplaceConfig();

    if (isLoading) {
        return (
            <section className="flex-1 flex flex-col bg-linear-to-b from-primary/10 to-transparent min-h-[60vh]">
                <div className="my-16 mx-auto flex-1 flex justify-center items-center">
                    <Spinner className="size-10 stroke-primary" />
                </div>
            </section>
        );
    }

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

    return <>{children}</>;
}
