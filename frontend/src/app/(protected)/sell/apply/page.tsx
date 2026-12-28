"use client";

import { MarketplaceGate } from "@/components/marketplace/marketplace-gate";
import { Spinner } from "@/components/ui/spinner";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { applyAsSeller, getSellerMe, SellerType } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

function SellerApplyContent() {
    const router = useRouter();
    const { config } = useMarketplaceConfig();
    const { data: existingSeller, isLoading } = useQuery({
        queryKey: ["seller", "me"],
        queryFn: getSellerMe,
        retry: false,
    });

    const [type, setType] = useState<SellerType>("INDIVIDUAL");
    const [displayName, setDisplayName] = useState("");
    const [businessName, setBusinessName] = useState("");
    const [bio, setBio] = useState("");
    const [phone, setPhone] = useState("");
    const [postalCode, setPostalCode] = useState("");
    const [city, setCity] = useState("");
    const [state, setState] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (existingSeller) {
            router.replace("/sell/dashboard");
        }
    }, [existingSeller, router]);

    if (isLoading || existingSeller) {
        return (
            <div className="flex-1 flex justify-center items-center py-28">
                <Spinner className="size-10 stroke-primary" />
            </div>
        );
    }

    if (config && config.applicationsOpen === false) {
        return (
            <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-12">
                <div className="rounded-[24px] border bg-card p-6 sm:p-8 shadow-sm space-y-4 text-center">
                    <h1 className="text-2xl font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                        Seller Applications Are Paused
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        We&apos;re currently onboarding our latest batch of founding sellers. Check back soon!
                    </p>
                    <Link href="/sell" className="inline-block text-sm font-semibold text-primary hover:underline">
                        ← Back to Sell on CeleBrease
                    </Link>
                </div>
            </main>
        );
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);
        if (!displayName.trim() || !phone.trim() || !postalCode.trim() || !city.trim() || !state.trim()) {
            const msg = "Please fill in all required fields.";
            setFormError(msg);
            toast.error(msg);
            return;
        }
        if (state.trim().length !== 2) {
            const msg = "Please enter a 2-letter state abbreviation (e.g. CA).";
            setFormError(msg);
            toast.error(msg);
            return;
        }
        if (type === "BUSINESS" && !businessName.trim()) {
            const msg = "Please enter your business name.";
            setFormError(msg);
            toast.error(msg);
            return;
        }

        setSubmitting(true);
        try {
            await applyAsSeller({
                type,
                displayName: displayName.trim(),
                businessName: type === "BUSINESS" ? businessName.trim() : undefined,
                bio: bio.trim(),
                phone: phone.trim(),
                postalCode: postalCode.trim(),
                city: city.trim(),
                state: state.trim().toUpperCase(),
            });
            toast.success("Application submitted! Prepare draft listings while we review.");
            router.push("/sell/dashboard");
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Failed to submit application";
            setFormError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="flex-1 max-w-2xl w-full mx-auto px-6 py-12">
            <div className="rounded-[24px] border bg-card p-6 sm:p-8 shadow-sm space-y-6">
                <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-primary">Founding Seller Application · $0 Listing Fees</span>
                    <h1 className="text-3xl font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                        Apply to Sell on CeleBrease
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Individuals and businesses are both welcome. After submitting, you can immediately prepare draft listings and connect Stripe payouts while we review your application.
                    </p>
                    {config?.scope === "LOCAL" && (config.regions?.length ?? 0) > 0 && (
                        <p className="text-xs text-muted-foreground">
                            Active local-first regions: {config.regions.map((r) => r.name).join(" · ")}
                        </p>
                    )}
                </div>

                {formError && (
                    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                        {formError}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-sm font-semibold">Seller Type</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {(["INDIVIDUAL", "BUSINESS"] as const).map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setType(t)}
                                    className={`p-3.5 rounded-xl border text-left transition-all ${
                                        type === t ? "border-primary bg-primary/5 ring-2 ring-primary/15" : "border-border"
                                    }`}
                                >
                                    <div className="font-semibold text-sm">{t === "INDIVIDUAL" ? "Individual" : "Business"}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {t === "INDIVIDUAL" ? "Independent stylist or collector" : "Event or décor company"}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="sa-display" className="text-sm font-semibold">Shop / Display Name *</label>
                        <input
                            id="sa-display"
                            required
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="e.g. Bay Area Festive Studio"
                            className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                        />
                    </div>

                    {type === "BUSINESS" && (
                        <div className="space-y-1.5">
                            <label htmlFor="sa-biz" className="text-sm font-semibold">Legal Business Name *</label>
                            <input
                                id="sa-biz"
                                required
                                value={businessName}
                                onChange={(e) => setBusinessName(e.target.value)}
                                placeholder="e.g. Festive Studio LLC"
                                className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                            />
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label htmlFor="sa-bio" className="text-sm font-semibold">Bio / About Your Décor</label>
                        <textarea
                            id="sa-bio"
                            rows={3}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Share your styling aesthetic and the types of celebrations you love..."
                            className="w-full p-3.5 rounded-xl border bg-background text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label htmlFor="sa-phone" className="text-sm font-semibold">Phone *</label>
                            <input
                                id="sa-phone"
                                type="tel"
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="(415) 555-0199"
                                className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="sa-zip" className="text-sm font-semibold">ZIP Code *</label>
                            <input
                                id="sa-zip"
                                required
                                value={postalCode}
                                onChange={(e) => setPostalCode(e.target.value)}
                                placeholder="94107"
                                maxLength={10}
                                className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label htmlFor="sa-city" className="text-sm font-semibold">City *</label>
                            <input
                                id="sa-city"
                                required
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="San Francisco"
                                className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="sa-state" className="text-sm font-semibold">State *</label>
                            <input
                                id="sa-state"
                                required
                                maxLength={2}
                                value={state}
                                onChange={(e) => setState(e.target.value)}
                                placeholder="CA"
                                className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm uppercase"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-12 rounded-full font-bold text-white text-sm transition-opacity disabled:opacity-50"
                        style={{ background: "linear-gradient(to right, #9B2FC9, #DC0075)" }}
                    >
                        {submitting ? "Submitting Application…" : "Submit Seller Application"}
                    </button>
                </form>
            </div>
        </main>
    );
}

export default function SellerApplyPage() {
    return (
        <MarketplaceGate>
            <SellerApplyContent />
        </MarketplaceGate>
    );
}
