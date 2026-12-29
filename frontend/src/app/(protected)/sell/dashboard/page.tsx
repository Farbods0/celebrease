"use client";

import { MarketplaceGate } from "@/components/marketplace/marketplace-gate";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    deleteSellerKit,
    getSellerKits,
    getSellerMe,
    getSellerOrders,
    getSellerPayouts,
    getSellerStripeStatus,
    InspectionCondition,
    inspectSellerOrderReturn,
    markSellerOrderDelivered,
    ModerationStatus,
    PayoutStatus,
    SellerMeResponse,
    SellerOrder,
    SellerStatus,
    shipSellerOrder,
    startSellerStripeOnboarding,
    submitSellerKitForReview,
    updateSellerMe,
} from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

function fmtMoney(val: string | number | null | undefined): string {
    const n = Number(val ?? 0);
    return Number.isNaN(n) ? "$0.00" : n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

const SELLER_STATUS_STYLE: Record<SellerStatus, { bg: string; text: string; label: string }> = {
    PENDING: { bg: "bg-amber-100 dark:bg-amber-950", text: "text-amber-800 dark:text-amber-200", label: "Pending Review" },
    APPROVED: { bg: "bg-emerald-100 dark:bg-emerald-950", text: "text-emerald-800 dark:text-emerald-200", label: "Approved" },
    REJECTED: { bg: "bg-red-100 dark:bg-red-950", text: "text-red-800 dark:text-red-200", label: "Rejected" },
    SUSPENDED: { bg: "bg-zinc-200 dark:bg-zinc-800", text: "text-zinc-800 dark:text-zinc-200", label: "Suspended" },
};

const MOD_STATUS_STYLE: Record<ModerationStatus, { bg: string; text: string; label: string }> = {
    DRAFT: { bg: "bg-zinc-100 dark:bg-zinc-800", text: "text-zinc-700 dark:text-zinc-300", label: "Draft" },
    PENDING_REVIEW: { bg: "bg-amber-100 dark:bg-amber-950", text: "text-amber-800 dark:text-amber-200", label: "Pending Review" },
    APPROVED: { bg: "bg-emerald-100 dark:bg-emerald-950", text: "text-emerald-800 dark:text-emerald-200", label: "Approved" },
    REJECTED: { bg: "bg-red-100 dark:bg-red-950", text: "text-red-800 dark:text-red-200", label: "Rejected" },
};

const PAYOUT_STATUS_LABEL: Record<PayoutStatus, string> = {
    NOT_APPLICABLE: "N/A",
    HELD: "Held (New Seller)",
    SCHEDULED: "Scheduled",
    RELEASED: "Released",
    REVERSED: "Reversed",
    FAILED: "Failed",
};

function SellerDashboardInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();

    const initialTab = searchParams.get("tab") || "overview";
    const [tab, setTab] = useState(initialTab);

    const { data: seller, isLoading: sellerLoading } = useQuery({
        queryKey: ["seller", "me"],
        queryFn: getSellerMe,
        retry: false,
    });

    const { data: stripeStatus, refetch: refetchStripe } = useQuery({
        queryKey: ["seller", "stripe", "status"],
        queryFn: getSellerStripeStatus,
        enabled: !!seller,
        retry: false,
    });

    const { data: kitsData, isLoading: kitsLoading } = useQuery({
        queryKey: ["seller", "kits"],
        queryFn: getSellerKits,
        enabled: !!seller,
    });

    const { data: ordersData, isLoading: ordersLoading } = useQuery({
        queryKey: ["seller", "orders"],
        queryFn: getSellerOrders,
        enabled: !!seller,
    });

    const { data: payoutsData, isLoading: payoutsLoading } = useQuery({
        queryKey: ["seller", "payouts"],
        queryFn: getSellerPayouts,
        enabled: !!seller,
    });

    // Redirect if not yet applied
    useEffect(() => {
        if (!sellerLoading && seller === null) {
            router.replace("/sell/apply");
        }
    }, [seller, sellerLoading, router]);

    // Handle ?stripe=return
    useEffect(() => {
        if (searchParams.get("stripe") === "return" && seller) {
            void refetchStripe();
            void queryClient.invalidateQueries({ queryKey: ["seller", "me"] });
            toast.success("Returned from Stripe onboarding. Checking account status…");
        }
    }, [searchParams, seller, refetchStripe, queryClient]);

    // Order dialogs state
    const [shipOrder, setShipOrder] = useState<SellerOrder | null>(null);
    const [trackingNumber, setTrackingNumber] = useState("");
    const [trackingUrl, setTrackingUrl] = useState("");
    const [orderBusy, setOrderBusy] = useState(false);

    const [inspectOrder, setInspectOrder] = useState<SellerOrder | null>(null);
    const [inspectCondition, setInspectCondition] = useState<InspectionCondition>("GOOD");
    const [forfeitAmount, setForfeitAmount] = useState("0");
    const [inspectNotes, setInspectNotes] = useState("");

    const [onboardingBusy, setOnboardingBusy] = useState(false);
    const [busyKitId, setBusyKitId] = useState<string | null>(null);
    const [deleteKitTarget, setDeleteKitTarget] = useState<{ id: string; title: string } | null>(null);
    const [deliveringOrderId, setDeliveringOrderId] = useState<string | null>(null);

    useEffect(() => {
        const urlTab = searchParams.get("tab");
        if (urlTab) setTab(urlTab);
    }, [searchParams]);

    if (sellerLoading || !seller) {
        return (
            <div className="flex-1 flex justify-center items-center py-28">
                <Spinner className="size-10 stroke-primary" />
            </div>
        );
    }

    const statusMeta = SELLER_STATUS_STYLE[seller.status];
    const kits = kitsData?.items ?? [];
    const orders = ordersData?.items ?? [];
    const payouts = payoutsData?.items ?? [];

    const handleStripeOnboard = async () => {
        setOnboardingBusy(true);
        try {
            const { url } = await startSellerStripeOnboarding();
            if (url) {
                window.location.href = url;
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to start Stripe onboarding");
            setOnboardingBusy(false);
        }
    };

    const handleSubmitKit = async (id: string) => {
        setBusyKitId(id);
        try {
            await submitSellerKitForReview(id);
            toast.success("Listing submitted for review!");
            await queryClient.invalidateQueries({ queryKey: ["seller", "kits"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to submit listing");
        } finally {
            setBusyKitId(null);
        }
    };

    const handleDeleteKit = (id: string, title?: string) => {
        setDeleteKitTarget({ id, title: title || "this listing" });
    };

    const confirmDeleteKit = async () => {
        if (!deleteKitTarget || busyKitId === deleteKitTarget.id) return;
        const targetId = deleteKitTarget.id;
        setBusyKitId(targetId);
        try {
            await deleteSellerKit(targetId);
            toast.success("Listing deleted");
            setDeleteKitTarget(null);
            await queryClient.invalidateQueries({ queryKey: ["seller", "kits"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to delete listing");
        } finally {
            setBusyKitId(null);
        }
    };

    const handleShipSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!shipOrder || !trackingNumber.trim()) return;
        setOrderBusy(true);
        try {
            await shipSellerOrder(shipOrder.id, {
                trackingNumber: trackingNumber.trim(),
                trackingUrl: trackingUrl.trim() || undefined,
            });
            toast.success("Order marked as shipped!");
            setShipOrder(null);
            setTrackingNumber("");
            setTrackingUrl("");
            await queryClient.invalidateQueries({ queryKey: ["seller", "orders"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to mark shipped");
        } finally {
            setOrderBusy(false);
        }
    };

    const handleMarkDelivered = async (orderId: string) => {
        setDeliveringOrderId(orderId);
        try {
            await markSellerOrderDelivered(orderId);
            toast.success("Order marked as delivered!");
            await queryClient.invalidateQueries({ queryKey: ["seller", "orders"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to mark delivered");
        } finally {
            setDeliveringOrderId(null);
        }
    };

    const handleInspectSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inspectOrder) return;
        const maxDep = Number(inspectOrder.deposit ?? 0);
        const forfeit = Number(forfeitAmount || 0);
        if (forfeit < 0 || forfeit > maxDep) {
            toast.error(`Forfeit amount must be between $0 and $${maxDep}`);
            return;
        }
        setOrderBusy(true);
        try {
            await inspectSellerOrderReturn(inspectOrder.id, {
                condition: inspectCondition,
                depositForfeitAmount: forfeit,
                notes: inspectNotes.trim() || undefined,
            });
            toast.success("Return inspection submitted!");
            setInspectOrder(null);
            setInspectCondition("GOOD");
            setForfeitAmount("0");
            setInspectNotes("");
            await queryClient.invalidateQueries({ queryKey: ["seller", "orders"] });
            await queryClient.invalidateQueries({ queryKey: ["seller", "payouts"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to submit inspection");
        } finally {
            setOrderBusy(false);
        }
    };

    return (
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="text-3xl font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                            {seller.displayName}
                        </h1>
                        <span className={`text-xs font-bold uppercase px-3 py-1 rounded-full ${statusMeta.bg} ${statusMeta.text}`}>
                            {statusMeta.label}
                        </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                        {seller.city}, {seller.state} ·{" "}
                        <Link href={`/shop/${seller.slug}`} className="text-primary font-semibold hover:underline">
                            View Public Storefront →
                        </Link>
                    </p>
                </div>

                <Link
                    href="/sell/listings/new"
                    className="px-5 h-10 rounded-full text-sm font-bold text-white inline-flex items-center"
                    style={{ background: "linear-gradient(to right, #9B2FC9, #DC0075)" }}
                >
                    + New Listing
                </Link>
            </div>

            <Tabs value={tab} onValueChange={setTab} className="space-y-6">
                <TabsList className="flex flex-wrap h-auto gap-1">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="listings">Listings ({kits.length})</TabsTrigger>
                    <TabsTrigger value="orders">Orders ({orders.length})</TabsTrigger>
                    <TabsTrigger value="payouts">Payouts</TabsTrigger>
                    <TabsTrigger value="profile">Profile</TabsTrigger>
                </TabsList>

                {/* OVERVIEW */}
                <TabsContent value="overview" className="space-y-6">
                    {seller.status === "APPROVED" && (!(stripeStatus?.payoutsEnabled || seller.payoutsEnabled) || kits.length === 0) && (
                        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-5 text-sm text-emerald-900 dark:text-emerald-200 space-y-2">
                            <div className="font-bold">You&apos;re Approved! Next Steps to Start Earning:</div>
                            <ul className="list-disc pl-5 space-y-1">
                                {!(stripeStatus?.payoutsEnabled || seller.payoutsEnabled) && (
                                    <li>Connect your bank account via <strong>Stripe Express</strong> below so payouts transfer automatically.</li>
                                )}
                                {kits.length === 0 && (
                                    <li>
                                        Create your first kit listing (<Link href="/sell/listings/new" className="underline font-semibold">+ New Listing</Link>) and submit it for review ($0 listing fee).
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                    {seller.status === "PENDING" && (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-5 text-sm text-amber-900 dark:text-amber-200">
                            <strong>Application Under Review:</strong> Your seller account is pending admin approval. You can prepare draft listings and connect Stripe payouts in the meantime.
                        </div>
                    )}
                    {seller.status === "REJECTED" && (
                        <div className="rounded-2xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800 p-5 text-sm text-red-900 dark:text-red-200">
                            <strong>Application Rejected:</strong> {seller.rejectionReason || "Please update your profile details and contact support."}
                        </div>
                    )}
                    {seller.status === "SUSPENDED" && (
                        <div className="rounded-2xl border border-zinc-300 bg-zinc-100 dark:bg-zinc-900 p-5 text-sm">
                            <strong>Account Suspended:</strong> Your seller account is currently suspended. Contact support for assistance.
                        </div>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-2xl border bg-card p-5">
                            <div className="text-xs font-semibold uppercase text-muted-foreground">Total Listings</div>
                            <div className="text-3xl font-bold mt-1">{seller.stats?.totalListings ?? kits.length}</div>
                        </div>
                        <div className="rounded-2xl border bg-card p-5">
                            <div className="text-xs font-semibold uppercase text-muted-foreground">Completed Orders</div>
                            <div className="text-3xl font-bold mt-1">{seller.completedOrders ?? 0}</div>
                        </div>
                        <div className="rounded-2xl border bg-card p-5">
                            <div className="text-xs font-semibold uppercase text-muted-foreground">Payouts Status</div>
                            <div className="text-lg font-bold mt-2">
                                {(stripeStatus?.payoutsEnabled || seller.payoutsEnabled) ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">✓ Enabled</span>
                                ) : (
                                    <span className="text-amber-600 dark:text-amber-400">Action Required</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Stripe Connect */}
                    <div className="rounded-2xl border bg-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <h2 className="text-lg font-bold">Stripe Express Payouts</h2>
                            <p className="text-sm text-muted-foreground">
                                {stripeStatus?.payoutsEnabled || seller.payoutsEnabled
                                    ? "Your Stripe account is connected and ready to receive payouts."
                                    : "Connect your bank account via Stripe Express to receive automatic order payouts."}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handleStripeOnboard}
                            disabled={onboardingBusy}
                            className="px-5 h-11 rounded-full text-sm font-bold text-white shrink-0 disabled:opacity-50"
                            style={{ background: "linear-gradient(to right, #9B2FC9, #DC0075)" }}
                        >
                            {onboardingBusy
                                ? "Redirecting…"
                                : stripeStatus?.payoutsEnabled || seller.payoutsEnabled
                                    ? "Manage Stripe Account"
                                    : "Connect Stripe Payouts"}
                        </button>
                    </div>
                </TabsContent>

                {/* LISTINGS */}
                <TabsContent value="listings" className="space-y-4">
                    {kitsLoading ? (
                        <div className="py-12 flex justify-center"><Spinner className="size-8 stroke-primary" /></div>
                    ) : kits.length === 0 ? (
                        <div className="rounded-2xl border border-dashed p-12 text-center space-y-3">
                            <p className="text-muted-foreground">You haven&apos;t created any listings yet.</p>
                            <Link href="/sell/listings/new" className="inline-block text-sm font-bold text-primary hover:underline">
                                Create your first listing →
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {kits.map((kit) => {
                                const mod = MOD_STATUS_STYLE[kit.moderationStatus];
                                const thumb = resolveImageUrl(kit.images?.[0]);
                                return (
                                    <div key={kit.id} className="rounded-2xl border bg-card p-4 flex gap-4">
                                        <div className="size-24 rounded-xl overflow-hidden bg-muted shrink-0">
                                            {thumb ? (
                                                <img src={thumb} alt={kit.title ?? "Kit"} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-2xl">🎁</div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${mod.bg} ${mod.text}`}>
                                                    {mod.label}
                                                </span>
                                                <span className="text-xs text-muted-foreground">{kit.tier} · Stock: {kit.sellerStock}</span>
                                            </div>
                                            <div className="font-bold truncate">{kit.title || "Untitled Kit"}</div>
                                            <div className="text-xs text-muted-foreground">
                                                30d: ${Number(kit.price30Day)} · 60d: ${Number(kit.price60Day)} · Deposit: ${Number(kit.deposit)}
                                            </div>
                                            {kit.moderationStatus === "REJECTED" && kit.rejectionReason && (
                                                <p className="text-xs text-destructive">Reason: {kit.rejectionReason}</p>
                                            )}
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                <Link
                                                    href={`/sell/listings/${kit.id}`}
                                                    className="px-3 py-1 rounded-full border text-xs font-semibold hover:bg-muted"
                                                >
                                                    Edit
                                                </Link>
                                                {(kit.moderationStatus === "DRAFT" || kit.moderationStatus === "REJECTED") && (
                                                    <button
                                                        type="button"
                                                        disabled={busyKitId === kit.id}
                                                        onClick={() => handleSubmitKit(kit.id)}
                                                        className="px-3 py-1 rounded-full text-xs font-semibold text-white disabled:opacity-50"
                                                        style={{ background: "var(--cb-purple)" }}
                                                    >
                                                        {busyKitId === kit.id ? "Submitting…" : "Submit for Review"}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={busyKitId === kit.id}
                                                    onClick={() => handleDeleteKit(kit.id, kit.title ?? undefined)}
                                                    className="px-3 py-1 rounded-full border text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </TabsContent>

                {/* ORDERS */}
                <TabsContent value="orders" className="space-y-4">
                    {ordersLoading ? (
                        <div className="py-12 flex justify-center"><Spinner className="size-8 stroke-primary" /></div>
                    ) : orders.length === 0 ? (
                        <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
                            No orders yet.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {orders.map((o) => (
                                <div key={o.id} className="rounded-2xl border bg-card p-5 flex flex-col sm:flex-row justify-between gap-4">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold">{o.kit?.title || o.holiday?.name || `Order ${o.orderNumber ?? o.id.slice(0, 8)}`}</span>
                                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted">{o.status}</span>
                                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">{o.fulfillmentMethod}</span>
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Rental: {new Date(o.startDate).toLocaleDateString()} – {new Date(o.endDate).toLocaleDateString()}
                                            {o.shippingAddress?.city ? ` · ${o.shippingAddress.city}, ${o.shippingAddress.state}` : ""}
                                        </div>
                                        <div className="text-sm">
                                            Rental: <strong>{fmtMoney(o.rentalFee)}</strong> · Deposit: <strong>{fmtMoney(o.deposit)}</strong> · Net Payout: <strong className="text-emerald-600">{fmtMoney(o.sellerPayout)}</strong>
                                        </div>
                                        {o.trackingNumber && (
                                            <div className="text-xs text-muted-foreground">
                                                Tracking: {o.trackingNumber}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        {(o.status === "PENDING" || o.status === "RESERVED") && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShipOrder(o);
                                                    setTrackingNumber(o.trackingNumber ?? "");
                                                    setTrackingUrl(o.trackingUrl ?? "");
                                                }}
                                                className="px-3.5 py-1.5 rounded-full border text-xs font-semibold hover:bg-muted"
                                            >
                                                Ship
                                            </button>
                                        )}
                                        {(o.status === "SHIPPED" || o.status === "PENDING") && (
                                            <button
                                                type="button"
                                                disabled={deliveringOrderId === o.id}
                                                onClick={() => handleMarkDelivered(o.id)}
                                                className="px-3.5 py-1.5 rounded-full border text-xs font-semibold hover:bg-muted disabled:opacity-50"
                                            >
                                                {deliveringOrderId === o.id ? "Updating…" : "Mark Delivered"}
                                            </button>
                                        )}
                                        {(o.status === "DELIVERED" ||
                                            o.status === "RETURN_REQUESTED" ||
                                            o.status === "RETURN_IN_TRANSIT" ||
                                            o.status === "RETURN_RECEIVED") && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setInspectOrder(o);
                                                    setInspectCondition("GOOD");
                                                    setForfeitAmount("0");
                                                    setInspectNotes("");
                                                }}
                                                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-white"
                                                style={{ background: "var(--cb-purple)" }}
                                            >
                                                Inspect Return
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </TabsContent>

                {/* PAYOUTS */}
                <TabsContent value="payouts">
                    {payoutsLoading ? (
                        <div className="py-12 flex justify-center"><Spinner className="size-8 stroke-primary" /></div>
                    ) : payouts.length === 0 ? (
                        <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
                            No payouts recorded yet.
                        </div>
                    ) : (
                        <div className="rounded-2xl border bg-card overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse">
                                <thead>
                                    <tr className="border-b bg-muted/40">
                                        <th className="p-3.5 font-semibold">Order</th>
                                        <th className="p-3.5 font-semibold">Rental</th>
                                        <th className="p-3.5 font-semibold">Commission</th>
                                        <th className="p-3.5 font-semibold">Shipping</th>
                                        <th className="p-3.5 font-semibold">Net Payout</th>
                                        <th className="p-3.5 font-semibold">Status</th>
                                        <th className="p-3.5 font-semibold">Release Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payouts.map((p) => (
                                        <tr key={p.id} className="border-b last:border-b-0">
                                            <td className="p-3.5 font-medium">{p.orderNumber ?? p.orderId.slice(0, 8)}</td>
                                            <td className="p-3.5">{fmtMoney(p.rentalFee)}</td>
                                            <td className="p-3.5 text-muted-foreground">-{fmtMoney(p.platformCommission)}</td>
                                            <td className="p-3.5">{fmtMoney(p.shippingFee)}</td>
                                            <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">{fmtMoney(p.sellerPayout)}</td>
                                            <td className="p-3.5">{PAYOUT_STATUS_LABEL[p.payoutStatus] ?? p.payoutStatus}</td>
                                            <td className="p-3.5 text-muted-foreground">
                                                {p.payoutReleaseAt ? new Date(p.payoutReleaseAt).toLocaleDateString() : "—"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </TabsContent>

                {/* PROFILE */}
                <TabsContent value="profile">
                    <SellerProfileForm seller={seller} />
                </TabsContent>
            </Tabs>

            {/* Ship Dialog */}
            <Dialog open={!!shipOrder} onOpenChange={(open) => !open && setShipOrder(null)}>
                <DialogContent>
                    <DialogTitle>Mark Order as Shipped</DialogTitle>
                    <DialogDescription>Enter the carrier tracking number for this shipment.</DialogDescription>
                    <form onSubmit={handleShipSubmit} className="space-y-4 mt-2">
                        <div className="space-y-1">
                            <label htmlFor="ship-tn" className="text-xs font-semibold">Tracking Number *</label>
                            <input id="ship-tn" required value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="ship-url" className="text-xs font-semibold">Tracking URL (optional)</label>
                            <input id="ship-url" type="url" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                        </div>
                        <button type="submit" disabled={orderBusy} className="w-full h-10 rounded-full text-sm font-bold text-white" style={{ background: "var(--cb-purple)" }}>
                            {orderBusy ? "Saving…" : "Confirm Shipment"}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Inspect Return Dialog */}
            <Dialog open={!!inspectOrder} onOpenChange={(open) => !open && setInspectOrder(null)}>
                <DialogContent>
                    <DialogTitle>Inspect Returned Kit</DialogTitle>
                    <DialogDescription>
                        Report the condition of the returned kit. Deposit: {fmtMoney(inspectOrder?.deposit)}.
                    </DialogDescription>
                    <form onSubmit={handleInspectSubmit} className="space-y-4 mt-2">
                        <div className="space-y-1">
                            <label htmlFor="insp-cond" className="text-xs font-semibold">Condition</label>
                            <select
                                id="insp-cond"
                                value={inspectCondition}
                                onChange={(e) => setInspectCondition(e.target.value as InspectionCondition)}
                                className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                            >
                                <option value="GOOD">Good (Full Deposit Refund)</option>
                                <option value="DAMAGED">Damaged</option>
                                <option value="MISSING">Missing Items</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="insp-forfeit" className="text-xs font-semibold">
                                Deposit Forfeit Amount ($) (max ${Number(inspectOrder?.deposit ?? 0)})
                            </label>
                            <input
                                id="insp-forfeit"
                                type="number"
                                step="0.01"
                                min={0}
                                max={Number(inspectOrder?.deposit ?? 0)}
                                value={forfeitAmount}
                                onChange={(e) => setForfeitAmount(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                            />
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="insp-notes" className="text-xs font-semibold">Inspection Notes</label>
                            <textarea
                                id="insp-notes"
                                rows={3}
                                value={inspectNotes}
                                onChange={(e) => setInspectNotes(e.target.value)}
                                className="w-full p-3 rounded-xl border bg-background text-sm"
                            />
                        </div>
                        <button type="submit" disabled={orderBusy} className="w-full h-10 rounded-full text-sm font-bold text-white" style={{ background: "var(--cb-purple)" }}>
                            {orderBusy ? "Submitting…" : "Submit Inspection"}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Listing Confirmation Dialog */}
            <Dialog open={!!deleteKitTarget} onOpenChange={(open) => !open && busyKitId === null && setDeleteKitTarget(null)}>
                <DialogContent>
                    <DialogTitle>Delete Listing</DialogTitle>
                    <DialogDescription>
                        Are you sure you want to delete <strong>{deleteKitTarget?.title}</strong>? This action cannot be undone.
                    </DialogDescription>
                    <div className="flex justify-end gap-2 mt-4">
                        <button
                            type="button"
                            disabled={busyKitId !== null}
                            onClick={() => setDeleteKitTarget(null)}
                            className="px-4 py-2 rounded-full border text-xs font-semibold hover:bg-muted disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={busyKitId !== null}
                            onClick={confirmDeleteKit}
                            className="px-4 py-2 rounded-full text-xs font-semibold text-white bg-destructive hover:opacity-90 disabled:opacity-50"
                        >
                            {busyKitId ? "Deleting…" : "Delete Listing"}
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </main>
    );
}

function SellerProfileForm({ seller }: { seller: SellerMeResponse }) {
    const queryClient = useQueryClient();
    const [pDisplayName, setPDisplayName] = useState(seller.displayName ?? "");
    const [pBusinessName, setPBusinessName] = useState(seller.businessName ?? "");
    const [pBio, setPBio] = useState(seller.bio ?? "");
    const [pPhone, setPPhone] = useState(seller.phone ?? "");
    const [pPostalCode, setPPostalCode] = useState(seller.postalCode ?? "");
    const [pCity, setPCity] = useState(seller.city ?? "");
    const [pState, setPState] = useState(seller.state ?? "");
    const [savingProfile, setSavingProfile] = useState(false);

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            await updateSellerMe({
                displayName: pDisplayName.trim(),
                businessName: seller.type === "BUSINESS" ? pBusinessName.trim() : undefined,
                bio: pBio.trim(),
                phone: pPhone.trim(),
                postalCode: pPostalCode.trim(),
                city: pCity.trim(),
                state: pState.trim().toUpperCase(),
            });
            toast.success("Profile updated!");
            await queryClient.invalidateQueries({ queryKey: ["seller", "me"] });
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to update profile");
        } finally {
            setSavingProfile(false);
        }
    };

    return (
        <form onSubmit={handleSaveProfile} className="rounded-2xl border bg-card p-6 max-w-2xl space-y-4">
            <h2 className="text-lg font-bold">Seller Profile</h2>
            <div className="space-y-1">
                <label htmlFor="sp-display" className="text-xs font-semibold">Display Name</label>
                <input id="sp-display" required value={pDisplayName} onChange={(e) => setPDisplayName(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
            </div>
            {seller.type === "BUSINESS" && (
                <div className="space-y-1">
                    <label htmlFor="sp-biz" className="text-xs font-semibold">Business Name</label>
                    <input id="sp-biz" value={pBusinessName} onChange={(e) => setPBusinessName(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                </div>
            )}
            <div className="space-y-1">
                <label htmlFor="sp-bio" className="text-xs font-semibold">Bio</label>
                <textarea id="sp-bio" rows={3} value={pBio} onChange={(e) => setPBio(e.target.value)} className="w-full p-3 rounded-xl border bg-background text-sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label htmlFor="sp-phone" className="text-xs font-semibold">Phone</label>
                    <input id="sp-phone" required value={pPhone} onChange={(e) => setPPhone(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                </div>
                <div className="space-y-1">
                    <label htmlFor="sp-zip" className="text-xs font-semibold">ZIP Code</label>
                    <input id="sp-zip" required value={pPostalCode} onChange={(e) => setPPostalCode(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label htmlFor="sp-city" className="text-xs font-semibold">City</label>
                    <input id="sp-city" required value={pCity} onChange={(e) => setPCity(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm" />
                </div>
                <div className="space-y-1">
                    <label htmlFor="sp-state" className="text-xs font-semibold">State</label>
                    <input id="sp-state" required maxLength={2} value={pState} onChange={(e) => setPState(e.target.value)} className="w-full h-10 px-3 rounded-xl border bg-background text-sm uppercase" />
                </div>
            </div>
            <button
                type="submit"
                disabled={savingProfile}
                className="px-6 h-10 rounded-full text-sm font-bold text-white disabled:opacity-50"
                style={{ background: "linear-gradient(to right, #9B2FC9, #DC0075)" }}
            >
                {savingProfile ? "Saving…" : "Save Profile"}
            </button>
        </form>
    );
}

export default function SellerDashboardPage() {
    return (
        <MarketplaceGate>
            <Suspense fallback={<div className="flex-1 flex justify-center items-center py-28"><Spinner className="size-10 stroke-primary" /></div>}>
                <SellerDashboardInner />
            </Suspense>
        </MarketplaceGate>
    );
}
