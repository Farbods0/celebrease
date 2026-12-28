import { RouteSkeleton } from "@/components/main/route-skeleton";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
    marketplaceApi
    
    
    
    
} from "@/lib/api/marketplace";
import type {ApiMarketplaceRegion, ApiPricingBand, MarketplaceScope, PricingBandInput} from "@/lib/api/marketplace";
import { settingsApi  } from "@/lib/api/settings";
import type {ApiSiteSettings} from "@/lib/api/settings";
import type { KitTier } from "@/lib/api/kit";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Globe, MapPin, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/__main/marketplace/settings")({
    component: MarketplaceSettingsPage,
    pendingComponent: RouteSkeleton,
});

const TIER_ORDER: KitTier[] = ["STARTER", "PREMIUM", "ULTIMATE"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseAndValidateNotifyEmails(raw: string): { ok: true; normalized: string } | { ok: false; error: string } {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, normalized: "" };
    const parts = trimmed.split(",").map((p) => p.trim());
    if (parts.some((p) => p.length === 0)) {
        return { ok: false, error: "Remove empty entries or trailing commas in notification emails." };
    }
    const invalid = parts.filter((p) => !EMAIL_RE.test(p));
    if (invalid.length > 0) {
        return { ok: false, error: `Invalid email address: ${invalid.join(", ")}` };
    }
    return { ok: true, normalized: parts.join(", ") };
}

function MarketplaceSettingsPage() {
    const queryClient = useQueryClient();

    // Load SiteSettings
    const settingsQuery = useQuery({
        queryKey: ["settings"],
        queryFn: () => settingsApi.get(),
    });

    // Load Pricing Bands
    const bandsQuery = useQuery({
        queryKey: ["marketplace", "pricing-bands"],
        queryFn: () => marketplaceApi.getPricingBands(),
    });

    // Load Regions
    const regionsQuery = useQuery({
        queryKey: ["marketplace", "regions"],
        queryFn: () => marketplaceApi.listRegions(),
    });

    // Local editable state for settings
    const [marketplaceEnabled, setMarketplaceEnabled] = useState(false);
    const [marketplaceScope, setMarketplaceScope] = useState<MarketplaceScope>("LOCAL");
    const [sellerApplicationsOpen, setSellerApplicationsOpen] = useState(true);
    const [notifyEmailInput, setNotifyEmailInput] = useState("");
    const [commissionPctInput, setCommissionPctInput] = useState("10");
    const [buyerFeePctInput, setBuyerFeePctInput] = useState("5");
    const [buyerFeeMinInput, setBuyerFeeMinInput] = useState("2.99");
    const [maxShippingFeeInput, setMaxShippingFeeInput] = useState("35");
    const [holdOrdersInput, setHoldOrdersInput] = useState("3");
    const [payoutDelayInput, setPayoutDelayInput] = useState("3");

    // Confirm dialogs for master toggle and scope toggle
    const [pendingEnabledToggle, setPendingEnabledToggle] = useState<boolean | null>(null);
    const [pendingScopeToggle, setPendingScopeToggle] = useState<MarketplaceScope | null>(null);

    useEffect(() => {
        if (!settingsQuery.data) return;
        const s = settingsQuery.data;
        setMarketplaceEnabled(s.marketplaceEnabled);
        setMarketplaceScope(s.marketplaceScope);
        setSellerApplicationsOpen(s.sellerApplicationsOpen);
        setNotifyEmailInput(s.sellerApplicationNotifyEmail || "");
        setCommissionPctInput(String(Math.round(s.sellerCommissionPct * 1000) / 10));
        setBuyerFeePctInput(String(Math.round(s.buyerFeePct * 1000) / 10));
        setBuyerFeeMinInput(String(s.buyerFeeMin));
        setMaxShippingFeeInput(String(s.maxShippingFee));
        setHoldOrdersInput(String(s.newSellerHoldOrders));
        setPayoutDelayInput(String(s.payoutDelayDays));
    }, [settingsQuery.data]);

    const saveSettingsMutation = useMutation({
        mutationFn: (payload: Partial<ApiSiteSettings>) => settingsApi.update(payload),
        onSuccess: (updated) => {
            queryClient.setQueryData(["settings"], updated);
            toast.success("Marketplace settings saved");
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to save settings");
        },
    });

    const handleSaveFeesAndSettings = (e: React.FormEvent) => {
        e.preventDefault();
        const comm = Number(commissionPctInput);
        const buyerPct = Number(buyerFeePctInput);
        const buyerMin = Number(buyerFeeMinInput);
        const maxShip = Number(maxShippingFeeInput);
        const hold = Math.trunc(Number(holdOrdersInput));
        const delay = Math.trunc(Number(payoutDelayInput));

        if (!Number.isFinite(comm) || comm < 0 || comm > 100) {
            toast.error("Seller commission % must be between 0 and 100");
            return;
        }
        if (!Number.isFinite(buyerPct) || buyerPct < 0 || buyerPct > 100) {
            toast.error("Buyer fee % must be between 0 and 100");
            return;
        }
        if (!Number.isFinite(buyerMin) || buyerMin < 0) {
            toast.error("Minimum buyer fee must be >= 0");
            return;
        }
        if (!Number.isFinite(maxShip) || maxShip < 0) {
            toast.error("Max shipping fee must be >= 0");
            return;
        }
        if (!Number.isFinite(hold) || hold < 0 || !Number.isFinite(delay) || delay < 0) {
            toast.error("Hold orders and payout delay days must be >= 0");
            return;
        }

        saveSettingsMutation.mutate({
            marketplaceEnabled,
            marketplaceScope,
            sellerApplicationsOpen,
            sellerCommissionPct: comm / 100,
            buyerFeePct: buyerPct / 100,
            buyerFeeMin: buyerMin,
            maxShippingFee: maxShip,
            newSellerHoldOrders: hold,
            payoutDelayDays: delay,
        });
    };

    const confirmMasterToggle = () => {
        if (pendingEnabledToggle === null) return;
        const next = pendingEnabledToggle;
        setMarketplaceEnabled(next);
        setPendingEnabledToggle(null);
        saveSettingsMutation.mutate({ marketplaceEnabled: next });
    };

    const confirmScopeToggle = () => {
        if (!pendingScopeToggle) return;
        const next = pendingScopeToggle;
        setMarketplaceScope(next);
        setPendingScopeToggle(null);
        saveSettingsMutation.mutate({ marketplaceScope: next });
    };

    // Live Economics Preview
    const economics = useMemo(() => {
        const commRate = (Number(commissionPctInput) || 0) / 100;
        const buyerRate = (Number(buyerFeePctInput) || 0) / 100;
        const buyerMin = Number(buyerFeeMinInput) || 0;

        const computeSample = (rental: number, deposit: number, shipping: number, tax: number) => {
            const commission = rental * commRate;
            const buyerFee = Math.max(rental * buyerRate, buyerMin);
            const revenue = commission + buyerFee;
            const totalCharged = rental + deposit + shipping + tax;
            const stripeFee = totalCharged * 0.029 + 0.3;
            const sellerPayout = rental - commission + shipping;
            const payoutFee = sellerPayout * 0.0025 + 0.25;
            const activeAccountFee = 2.0;
            const net = revenue - stripeFee - payoutFee - activeAccountFee;
            return {
                rental,
                totalCharged,
                commission,
                buyerFee,
                revenue,
                stripeFee,
                payoutFee,
                activeAccountFee,
                net,
            };
        };

        return {
            starter: computeSample(59, 40, 15, 5),
            premium: computeSample(150, 65, 15, 12),
        };
    }, [commissionPctInput, buyerFeePctInput, buyerFeeMinInput]);

    return (
        <div className="content">
            <div className="page-head">
                <div>
                    <h1>Marketplace Settings</h1>
                    <div className="sub">Control marketplace visibility, geographic scope, fee economics, pricing bands, and regions.</div>
                </div>
                <span className={`status ${marketplaceEnabled ? "st-deliv" : "st-pend"}`}>
                    {marketplaceEnabled ? `Live · ${marketplaceScope}` : "Disabled (Dark)"}
                </span>
            </div>

            {/* 1. Feature Switches & Scope */}
            <div className="panel">
                <div className="panel-head">
                    <h3>Status &amp; Geographic Scope</h3>
                </div>
                <div className="panel-body space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
                        <div>
                            <div className="font-semibold text-sm">Enable Marketplace</div>
                            <div className="text-xs text-muted-foreground">
                                Master toggle. When off, all marketplace UI and seller checkouts are hidden on the customer site.
                            </div>
                        </div>
                        <Switch
                            checked={marketplaceEnabled}
                            disabled={settingsQuery.isLoading || saveSettingsMutation.isPending}
                            onCheckedChange={(checked) => setPendingEnabledToggle(checked)}
                            aria-label="Enable Marketplace"
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
                        <div>
                            <div className="font-semibold text-sm">Marketplace Scope</div>
                            <div className="text-xs text-muted-foreground">
                                {marketplaceScope === "LOCAL"
                                    ? "LOCAL: Only active regions can list and book seller kits."
                                    : "NATIONWIDE: Shipping kits are bookable across the US; pickup/delivery stay regional."}
                            </div>
                        </div>
                        <div className="seg" role="group" aria-label="Marketplace scope">
                            <button
                                type="button"
                                className={marketplaceScope === "LOCAL" ? "on" : ""}
                                onClick={() => {
                                    if (marketplaceScope !== "LOCAL") setPendingScopeToggle("LOCAL");
                                }}
                            >
                                LOCAL
                            </button>
                            <button
                                type="button"
                                className={marketplaceScope === "NATIONWIDE" ? "on" : ""}
                                onClick={() => {
                                    if (marketplaceScope !== "NATIONWIDE") setPendingScopeToggle("NATIONWIDE");
                                }}
                            >
                                NATIONWIDE
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
                        <div>
                            <div className="font-semibold text-sm">Seller Applications Open</div>
                            <div className="text-xs text-muted-foreground">
                                Allow new sellers to submit applications via /sell/apply.
                            </div>
                        </div>
                        <Switch
                            checked={sellerApplicationsOpen}
                            disabled={settingsQuery.isLoading || saveSettingsMutation.isPending}
                            onCheckedChange={(checked) => {
                                setSellerApplicationsOpen(checked);
                                saveSettingsMutation.mutate({ sellerApplicationsOpen: checked });
                            }}
                            aria-label="Seller Applications Open"
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="flex-1 max-w-md space-y-1">
                            <label htmlFor="seller-notify-email" className="font-semibold text-sm block">
                                Seller Application Notification Email
                            </label>
                            <div className="text-xs text-muted-foreground">
                                Applications always appear in <strong>Marketplace → Sellers</strong>. Enter an email (or comma-separated emails) to also receive alerts—defaults to Support Email / Superadmin if blank.
                            </div>
                            <Input
                                id="seller-notify-email"
                                type="text"
                                placeholder="e.g. farbods0@gmail.com"
                                value={notifyEmailInput}
                                onChange={(e) => setNotifyEmailInput(e.target.value)}
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={settingsQuery.isLoading || saveSettingsMutation.isPending}
                            onClick={() => {
                                const parsed = parseAndValidateNotifyEmails(notifyEmailInput);
                                if (!parsed.ok) {
                                    toast.error(parsed.error);
                                    return;
                                }
                                setNotifyEmailInput(parsed.normalized);
                                saveSettingsMutation.mutate({
                                    sellerApplicationNotifyEmail: parsed.normalized,
                                });
                            }}
                        >
                            Save Email
                        </Button>
                    </div>
                </div>
            </div>

            {/* 2. Fees & Payout Rules + Live Economics Preview */}
            <div className="grid-2">
                <form onSubmit={handleSaveFeesAndSettings} className="panel">
                    <div className="panel-head">
                        <h3>Fees &amp; Payout Rules</h3>
                    </div>
                    <div className="panel-body space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">Seller Commission (%)</label>
                                <div className="relative">
                                    <Input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max="100"
                                        value={commissionPctInput}
                                        onChange={(e) => setCommissionPctInput(e.target.value)}
                                        className="pr-8"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground">Applied to rental fee only (not deposit/shipping).</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">Buyer Service Fee (%)</label>
                                <div className="relative">
                                    <Input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max="100"
                                        value={buyerFeePctInput}
                                        onChange={(e) => setBuyerFeePctInput(e.target.value)}
                                        className="pr-8"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground">Shown to customer as Service fee.</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">Minimum Buyer Fee ($)</label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={buyerFeeMinInput}
                                    onChange={(e) => setBuyerFeeMinInput(e.target.value)}
                                />
                                <p className="text-[11px] text-muted-foreground">Floor to cover Stripe fixed costs on small orders.</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">Max Shipping Fee ($)</label>
                                <Input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={maxShippingFeeInput}
                                    onChange={(e) => setMaxShippingFeeInput(e.target.value)}
                                />
                                <p className="text-[11px] text-muted-foreground">Cap on seller-configured shipping fee.</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">New Seller Hold Orders</label>
                                <Input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={holdOrdersInput}
                                    onChange={(e) => setHoldOrdersInput(e.target.value)}
                                />
                                <p className="text-[11px] text-muted-foreground">First N orders held until return inspection.</p>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold text-muted-foreground">Payout Delay (Days)</label>
                                <Input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={payoutDelayInput}
                                    onChange={(e) => setPayoutDelayInput(e.target.value)}
                                />
                                <p className="text-[11px] text-muted-foreground">Days after delivery/pickup before release.</p>
                            </div>
                        </div>

                        <div className="pt-3 border-t flex justify-end">
                            <Button type="submit" disabled={saveSettingsMutation.isPending}>
                                <Save className="size-4" />
                                {saveSettingsMutation.isPending ? "Saving…" : "Save Fee Settings"}
                            </Button>
                        </div>
                    </div>
                </form>

                {/* Live Example Order Economics Card */}
                <div className="panel">
                    <div className="panel-head">
                        <h3>Example Order Economics</h3>
                        <span className="text-xs text-muted-foreground">Live break-even preview</span>
                    </div>
                    <div className="panel-body space-y-4">
                        <p className="text-xs text-muted-foreground">
                            Estimates platform net using Stripe 2.9% + $0.30, Connect payout 0.25% + $0.25, and $2.00 active-account fee (worst-case 1 order/month).
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <EconomicsSampleCard title="$59 Starter Rental" subtitle="$40 dep · $15 ship · ~$5 tax" data={economics.starter} />
                            <EconomicsSampleCard title="$150 Premium Rental" subtitle="$65 dep · $15 ship · ~$12 tax" data={economics.premium} />
                        </div>
                    </div>
                </div>
            </div>

            {settingsQuery.isError && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
                    Failed to load marketplace settings:{" "}
                    {settingsQuery.error instanceof Error ? settingsQuery.error.message : "Unknown error"}
                </div>
            )}

            {/* 3. Pricing Matrix Editor */}
            <PricingMatrixEditor
                bands={bandsQuery.data ?? []}
                isLoading={bandsQuery.isLoading}
                isError={bandsQuery.isError}
                error={bandsQuery.error}
            />

            {/* 4. Regions Editor */}
            <RegionsEditor
                regions={regionsQuery.data ?? []}
                isLoading={regionsQuery.isLoading}
                isError={regionsQuery.isError}
                error={regionsQuery.error}
            />

            {/* Master Enable Confirm Dialog */}
            <AlertDialog open={pendingEnabledToggle !== null} onOpenChange={(open) => !open && setPendingEnabledToggle(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {pendingEnabledToggle ? "Enable Marketplace?" : "Disable Marketplace?"}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {pendingEnabledToggle
                                ? "Enabling the marketplace will expose seller listings, storefronts, and /sell onboarding on the customer website."
                                : "Disabling the marketplace will immediately hide all marketplace UI and block new seller kit checkouts on the customer website."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction disabled={saveSettingsMutation.isPending} onClick={confirmMasterToggle}>
                            {pendingEnabledToggle ? "Enable Marketplace" : "Disable Marketplace"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Scope Confirm Dialog */}
            <AlertDialog open={pendingScopeToggle !== null} onOpenChange={(open) => !open && setPendingScopeToggle(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Switch scope to {pendingScopeToggle}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {pendingScopeToggle === "NATIONWIDE"
                                ? "In NATIONWIDE mode, seller kits that offer shipping become bookable from any US ZIP code. Local pickup and local delivery still require matching regions."
                                : "In LOCAL mode, only sellers and customers inside active regions can list and book seller kits. Customers outside active regions will see a regional availability banner."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction disabled={saveSettingsMutation.isPending} onClick={confirmScopeToggle}>
                            Switch to {pendingScopeToggle}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function EconomicsSampleCard({
    title,
    subtitle,
    data,
}: {
    title: string;
    subtitle: string;
    data: {
        totalCharged: number;
        commission: number;
        buyerFee: number;
        revenue: number;
        stripeFee: number;
        payoutFee: number;
        activeAccountFee: number;
        net: number;
    };
}) {
    const positive = data.net > 0;
    return (
        <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2 text-xs">
            <div>
                <div className="font-bold text-sm">{title}</div>
                <div className="text-[11px] text-muted-foreground">{subtitle} (${data.totalCharged.toFixed(0)} charged)</div>
            </div>
            <div className="space-y-1 pt-1 border-t">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Commission</span>
                    <span className="font-medium text-emerald-700">+${data.commission.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Buyer Service Fee</span>
                    <span className="font-medium text-emerald-700">+${data.buyerFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Stripe (2.9% + $0.30)</span>
                    <span className="font-medium text-rose-700">-${data.stripeFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Payout (0.25% + $0.25)</span>
                    <span className="font-medium text-rose-700">-${data.payoutFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Active Account Fee</span>
                    <span className="font-medium text-rose-700">-${data.activeAccountFee.toFixed(2)}</span>
                </div>
            </div>
            <div className="pt-2 border-t flex justify-between items-center font-bold text-sm">
                <span>Platform Net</span>
                <span className={positive ? "text-emerald-700" : "text-rose-700"}>
                    {positive ? "+" : ""}${data.net.toFixed(2)}
                </span>
            </div>
        </div>
    );
}

// ─── Pricing Matrix Editor ───────────────────────────────────────

function PricingMatrixEditor({
    bands,
    isLoading,
    isError,
    error,
}: {
    bands: ApiPricingBand[];
    isLoading: boolean;
    isError: boolean;
    error: unknown;
}) {
    const queryClient = useQueryClient();
    const [rows, setRows] = useState<PricingBandInput[]>([]);

    useEffect(() => {
        if (bands.length === 0) return;
        const sorted = [...bands].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
        setRows(
            sorted.map((b) => ({
                tier: b.tier,
                min30: Number(b.min30),
                max30: Number(b.max30),
                min60: Number(b.min60),
                max60: Number(b.max60),
                minDeposit: Number(b.minDeposit),
                maxDeposit: Number(b.maxDeposit),
                maxLocalDeliveryFee: Number(b.maxLocalDeliveryFee),
            })),
        );
    }, [bands]);

    const saveMutation = useMutation({
        mutationFn: (payload: PricingBandInput[]) => marketplaceApi.updatePricingBands(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "pricing-bands"] });
            toast.success("Pricing bands updated");
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to save pricing bands");
        },
    });

    const updateCell = (tier: KitTier, field: keyof Omit<PricingBandInput, "tier">, value: string) => {
        const num = Number(value);
        setRows((prev) =>
            prev.map((r) => (r.tier === tier ? { ...r, [field]: Number.isFinite(num) ? num : 0 } : r)),
        );
    };

    const validationErrors = useMemo(() => {
        const errs: string[] = [];
        for (const r of rows) {
            if (r.min30 < 0 || r.min60 < 0 || r.minDeposit < 0 || r.maxLocalDeliveryFee < 0) {
                errs.push(`${r.tier}: values must be >= 0.`);
            }
            if (r.min30 > r.max30) errs.push(`${r.tier}: 30-day min ($${r.min30}) cannot exceed max ($${r.max30}).`);
            if (r.min60 > r.max60) errs.push(`${r.tier}: 60-day min ($${r.min60}) cannot exceed max ($${r.max60}).`);
            if (r.minDeposit > r.maxDeposit) {
                errs.push(`${r.tier}: Deposit min ($${r.minDeposit}) cannot exceed max ($${r.maxDeposit}).`);
            }
        }
        return errs;
    }, [rows]);

    return (
        <div className="panel">
            <div className="panel-head">
                <h3>Pricing Matrix (Allowed Bands per Tier)</h3>
                <Button
                    size="sm"
                    disabled={isLoading || rows.length === 0 || validationErrors.length > 0 || saveMutation.isPending}
                    onClick={() => saveMutation.mutate(rows)}
                >
                    <Save className="size-4" />
                    {saveMutation.isPending ? "Saving…" : "Save Pricing Matrix"}
                </Button>
            </div>
            <div className="panel-body">
                {isLoading ? (
                    <div className="text-sm text-muted-foreground py-6 text-center">Loading pricing bands…</div>
                ) : isError ? (
                    <div className="text-sm text-rose-700 py-6 text-center">
                        Failed to load pricing bands: {error instanceof Error ? error.message : "Unknown error"}
                    </div>
                ) : rows.length === 0 ? (
                    <div className="text-sm text-muted-foreground py-6 text-center">No pricing bands found.</div>
                ) : (
                    <>
                        {validationErrors.length > 0 && (
                            <div className="mb-4 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
                                {validationErrors.map((err, i) => (
                                    <div key={i}>• {err}</div>
                                ))}
                            </div>
                        )}
                        <div style={{ overflowX: "auto" }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Tier</th>
                                        <th>30-Day Min ($)</th>
                                        <th>30-Day Max ($)</th>
                                        <th>60-Day Min ($)</th>
                                        <th>60-Day Max ($)</th>
                                        <th>Deposit Min ($)</th>
                                        <th>Deposit Max ($)</th>
                                        <th>Max Local Delivery ($)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => (
                                        <tr key={r.tier}>
                                            <td className="font-bold">{r.tier}</td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.min30}
                                                    onChange={(e) => updateCell(r.tier, "min30", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.max30}
                                                    onChange={(e) => updateCell(r.tier, "max30", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.min60}
                                                    onChange={(e) => updateCell(r.tier, "min60", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.max60}
                                                    onChange={(e) => updateCell(r.tier, "max60", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.minDeposit}
                                                    onChange={(e) => updateCell(r.tier, "minDeposit", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.maxDeposit}
                                                    onChange={(e) => updateCell(r.tier, "maxDeposit", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                            <td>
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={r.maxLocalDeliveryFee}
                                                    onChange={(e) => updateCell(r.tier, "maxLocalDeliveryFee", e.target.value)}
                                                    className="w-24"
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

// ─── Regions Editor ──────────────────────────────────────────────

function RegionsEditor({
    regions,
    isLoading,
    isError,
    error,
}: {
    regions: ApiMarketplaceRegion[];
    isLoading: boolean;
    isError: boolean;
    error: unknown;
}) {
    const queryClient = useQueryClient();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<ApiMarketplaceRegion | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ApiMarketplaceRegion | null>(null);

    const [name, setName] = useState("");
    const [zipPrefixes, setZipPrefixes] = useState<string[]>([]);
    const [zipInput, setZipInput] = useState("");
    const [isActive, setIsActive] = useState(true);

    const openCreate = () => {
        setEditing(null);
        setName("");
        setZipPrefixes([]);
        setZipInput("");
        setIsActive(true);
        setDialogOpen(true);
    };

    const openEdit = (r: ApiMarketplaceRegion) => {
        setEditing(r);
        setName(r.name);
        setZipPrefixes(r.zipPrefixes);
        setZipInput("");
        setIsActive(r.isActive);
        setDialogOpen(true);
    };

    const createMutation = useMutation({
        mutationFn: marketplaceApi.createRegion,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "regions"] });
            toast.success("Region created");
            setDialogOpen(false);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to create region"),
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof marketplaceApi.updateRegion>[1] }) =>
            marketplaceApi.updateRegion(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "regions"] });
            toast.success("Region updated");
            setDialogOpen(false);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to update region"),
    });

    const deleteMutation = useMutation({
        mutationFn: marketplaceApi.deleteRegion,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "regions"] });
            toast.success("Region deleted");
            setDeleteTarget(null);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to delete region"),
    });

    const addZipTokens = (raw: string) => {
        const tokens = raw
            .split(/[\s,]+/)
            .map((t) => t.trim())
            .filter(Boolean);
        if (tokens.length === 0) return;

        const invalid = tokens.filter((t) => !/^\d{3}$/.test(t));
        if (invalid.length > 0) {
            toast.error(`ZIP prefixes must be exactly 3 digits (invalid: ${invalid.join(", ")})`);
            return;
        }
        setZipPrefixes((prev) => Array.from(new Set([...prev, ...tokens])));
        setZipInput("");
    };

    const removeZip = (zip: string) => {
        setZipPrefixes((prev) => prev.filter((z) => z !== zip));
    };

    const handleSaveRegion = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) {
            toast.error("Region name is required");
            return;
        }
        let finalPrefixes = zipPrefixes;
        if (zipInput.trim()) {
            const pendingTokens = zipInput
                .split(/[\s,]+/)
                .map((t) => t.trim())
                .filter(Boolean);
            const invalid = pendingTokens.filter((t) => !/^\d{3}$/.test(t));
            if (invalid.length > 0) {
                toast.error(`ZIP prefixes must be exactly 3 digits (invalid: ${invalid.join(", ")})`);
                return;
            }
            finalPrefixes = Array.from(new Set([...zipPrefixes, ...pendingTokens]));
            setZipPrefixes(finalPrefixes);
            setZipInput("");
        }
        if (finalPrefixes.length === 0) {
            toast.error("Add at least one 3-digit ZIP prefix");
            return;
        }
        if (editing) {
            updateMutation.mutate({
                id: editing.id,
                payload: { name: trimmedName, zipPrefixes: finalPrefixes, isActive },
            });
        } else {
            createMutation.mutate({
                name: trimmedName,
                zipPrefixes: finalPrefixes,
                isActive,
                sortOrder: regions.length,
            });
        }
    };

    return (
        <div className="panel">
            <div className="panel-head">
                <div className="flex items-center gap-2">
                    <Globe className="size-4 text-muted-foreground" />
                    <h3>Active Regions</h3>
                </div>
                <Button size="sm" onClick={openCreate}>
                    <Plus className="size-4" /> Add Region
                </Button>
            </div>
            <div className="panel-body">
                {isLoading ? (
                    <div className="text-sm text-muted-foreground py-6 text-center">Loading regions…</div>
                ) : isError ? (
                    <div className="text-sm text-rose-700 py-6 text-center">
                        Failed to load regions: {error instanceof Error ? error.message : "Unknown error"}
                    </div>
                ) : regions.length === 0 ? (
                    <div className="text-sm text-muted-foreground py-6 text-center">No regions configured yet.</div>
                ) : (
                    <div className="space-y-3">
                        {regions.map((r) => (
                            <div
                                key={r.id}
                                className="rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                        <MapPin className="size-4 text-purple-600" />
                                        <span className="font-bold text-sm">{r.name}</span>
                                        <span className={`status ${r.isActive ? "st-deliv" : "st-pend"}`}>
                                            {r.isActive ? "Active" : "Inactive"}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {r.zipPrefixes.map((z) => (
                                            <span
                                                key={z}
                                                className="px-2 py-0.5 rounded-md bg-muted text-xs font-mono font-semibold"
                                            >
                                                {z}xx
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                    <Switch
                                        checked={r.isActive}
                                        disabled={updateMutation.isPending}
                                        onCheckedChange={(checked) =>
                                            updateMutation.mutate({ id: r.id, payload: { isActive: checked } })
                                        }
                                        aria-label={`Toggle ${r.name} active`}
                                    />
                                    <Button size="icon-xs" variant="outline" onClick={() => openEdit(r)} title="Edit region">
                                        <Pencil className="size-3.5" />
                                    </Button>
                                    <Button
                                        size="icon-xs"
                                        variant="destructive"
                                        onClick={() => setDeleteTarget(r)}
                                        title="Delete region"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add / Edit Region Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editing ? "Edit Region" : "Add Region"}</DialogTitle>
                        <DialogDescription>
                            Define a metro area and its 3-digit ZIP code prefixes (e.g. 940, 941).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSaveRegion} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-muted-foreground">Region Name</label>
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. SF Bay Area"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-muted-foreground">3-Digit ZIP Prefixes</label>
                            <div className="flex gap-2">
                                <Input
                                    value={zipInput}
                                    onChange={(e) => setZipInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === ",") {
                                            e.preventDefault();
                                            addZipTokens(zipInput);
                                        }
                                    }}
                                    placeholder="e.g. 941 (press Enter)"
                                />
                                <Button type="button" variant="outline" size="sm" onClick={() => addZipTokens(zipInput)}>
                                    Add
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {zipPrefixes.map((z) => (
                                    <span
                                        key={z}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 text-xs font-mono font-semibold"
                                    >
                                        {z}
                                        <button
                                            type="button"
                                            onClick={() => removeZip(z)}
                                            className="hover:text-rose-700"
                                            aria-label={`Remove ${z}`}
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted-foreground">Active</span>
                            <Switch checked={isActive} onCheckedChange={setIsActive} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                                {createMutation.isPending || updateMutation.isPending ? "Saving…" : "Save Region"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirm */}
            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete region?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete <b>{deleteTarget?.name}</b>? Sellers and customers in its ZIP prefixes will no longer be considered in-region.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
                        >
                            {deleteMutation.isPending ? "Deleting…" : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
