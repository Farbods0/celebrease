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
    marketplaceApi
    
    
} from "@/lib/api/marketplace";
import type {ApiMarketplacePayout, PayoutStatus} from "@/lib/api/marketplace";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Send, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/__main/marketplace/payouts")({
    component: PayoutsPage,
    pendingComponent: RouteSkeleton,
});

const FILTER_TABS: { label: string; value: PayoutStatus | "ALL" }[] = [
    { label: "All", value: "ALL" },
    { label: "Held", value: "HELD" },
    { label: "Scheduled", value: "SCHEDULED" },
    { label: "Released", value: "RELEASED" },
    { label: "Failed", value: "FAILED" },
    { label: "Reversed", value: "REVERSED" },
];

const PAYOUT_PILL: Record<PayoutStatus, { label: string; cls: string }> = {
    NOT_APPLICABLE: { label: "N/A", cls: "st-inspect" },
    HELD: { label: "Held", cls: "st-pend" },
    SCHEDULED: { label: "Scheduled", cls: "st-ship" },
    RELEASED: { label: "Released", cls: "st-deliv" },
    FAILED: { label: "Failed", cls: "st-cancelled" },
    REVERSED: { label: "Reversed", cls: "st-return-in-transit" },
};

function money(val?: number | string | null) {
    const n = Number(val ?? 0);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "$0.00";
}

function formatDate(iso?: string | null) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function canRelease(status: PayoutStatus) {
    return status === "HELD" || status === "SCHEDULED" || status === "FAILED";
}

function PayoutsPage() {
    const queryClient = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<PayoutStatus | "ALL">("ALL");
    const [releaseTarget, setReleaseTarget] = useState<ApiMarketplacePayout | null>(null);

    const payoutsQuery = useQuery({
        queryKey: ["marketplace", "payouts", statusFilter],
        queryFn: () => marketplaceApi.listPayouts(statusFilter),
    });

    const releaseMutation = useMutation({
        mutationFn: (orderId: string) => marketplaceApi.releasePayout(orderId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "payouts"] });
            toast.success("Payout released to seller");
            setReleaseTarget(null);
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to release payout");
        },
    });

    const payouts = payoutsQuery.data ?? [];

    const summary = useMemo(() => {
        const held = payouts.filter((p) => p.payoutStatus === "HELD");
        const scheduled = payouts.filter((p) => p.payoutStatus === "SCHEDULED");
        const released = payouts.filter((p) => p.payoutStatus === "RELEASED");
        const failed = payouts.filter((p) => p.payoutStatus === "FAILED");
        const sum = (arr: ApiMarketplacePayout[]) =>
            arr.reduce((acc, p) => acc + Number(p.sellerPayout), 0);
        return {
            total: payouts.length,
            heldCount: held.length,
            heldAmount: sum(held),
            scheduledCount: scheduled.length,
            scheduledAmount: sum(scheduled),
            releasedCount: released.length,
            releasedAmount: sum(released),
            failedCount: failed.length,
        };
    }, [payouts]);

    return (
        <div className="content">
            <div className="page-head">
                <div>
                    <h1>Seller Payouts</h1>
                    <div className="sub">Track held, scheduled, and released Stripe Connect transfers for marketplace orders.</div>
                </div>
            </div>

            {/* KPI strip */}
            <div className="kpis">
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Held Payouts</span>
                        <span className="ic" style={{ background: "var(--amber-bg)", color: "var(--amber)" }}>⏳</span>
                    </div>
                    <div className="val">{money(summary.heldAmount)}</div>
                    <span className="delta up"><span className="muted">{summary.heldCount} orders</span></span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Scheduled</span>
                        <span className="ic" style={{ background: "var(--blue-bg)", color: "var(--blue)" }}>📅</span>
                    </div>
                    <div className="val">{money(summary.scheduledAmount)}</div>
                    <span className="delta up"><span className="muted">{summary.scheduledCount} orders</span></span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Released</span>
                        <span className="ic" style={{ background: "var(--green-bg)", color: "var(--green)" }}>
                            <Wallet className="size-4" />
                        </span>
                    </div>
                    <div className="val">{money(summary.releasedAmount)}</div>
                    <span className="delta up"><span className="muted">{summary.releasedCount} orders</span></span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Failed</span>
                        <span className="ic" style={{ background: "var(--red-bg)", color: "var(--red)" }}>!</span>
                    </div>
                    <div className="val">{summary.failedCount}</div>
                    <span className="delta down"><span className="muted">Needs attention</span></span>
                </div>
            </div>

            {/* Table panel */}
            <div className="panel">
                <div className="panel-head">
                    <h3>Marketplace order payouts</h3>
                    <span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>
                        {payoutsQuery.isLoading ? "Loading…" : `${payouts.length} orders`}
                    </span>
                </div>

                <div
                    style={{
                        padding: "14px 20px",
                        borderBottom: "1px solid var(--line)",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 12,
                        background: "#fff",
                    }}
                >
                    <div className="seg" role="tablist" aria-label="Payout status filter" style={{ flexWrap: "wrap" }}>
                        {FILTER_TABS.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                role="tab"
                                aria-selected={statusFilter === t.value}
                                className={statusFilter === t.value ? "on" : ""}
                                onClick={() => setStatusFilter(t.value)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {payoutsQuery.isError ? (
                    <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--red)" }}>
                        Failed to load payouts: {payoutsQuery.error instanceof Error ? payoutsQuery.error.message : "Unknown error"}
                    </div>
                ) : (
                    <>
                        {/* Desktop table */}
                        <div className="hidden md:block" style={{ overflowX: "auto" }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Order</th>
                                        <th>Seller</th>
                                        <th>Fulfillment</th>
                                        <th>Rental</th>
                                        <th>Commission</th>
                                        <th>Buyer Fee</th>
                                        <th>Seller Payout</th>
                                        <th>Release At</th>
                                        <th>Payout Status</th>
                                        <th style={{ textAlign: "right" }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payoutsQuery.isLoading ? (
                                        <tr>
                                            <td colSpan={10} style={{ textAlign: "center", padding: 36, color: "var(--ink-soft)" }}>
                                                Loading payouts…
                                            </td>
                                        </tr>
                                    ) : payouts.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} style={{ textAlign: "center", padding: 48, color: "var(--ink-soft)" }}>
                                                No marketplace payouts found.
                                            </td>
                                        </tr>
                                    ) : (
                                        payouts.map((p) => {
                                            const pill = PAYOUT_PILL[p.payoutStatus] ?? {
                                                label: p.payoutStatus,
                                                cls: "st-pend",
                                            };
                                            const releasable = canRelease(p.payoutStatus);
                                            return (
                                                <tr key={p.id}>
                                                    <td>
                                                        <div className="oid">#{p.orderNumber ?? p.id.slice(0, 8)}</div>
                                                        <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{formatDate(p.createdAt)}</div>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontWeight: 600 }}>{p.seller?.displayName ?? p.sellerId}</div>
                                                        <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                                                            {p.seller?.payoutsEnabled ? "Stripe ready" : "Stripe pending"}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: 12.5 }}>{p.fulfillmentMethod ?? "SHIPPING"}</div>
                                                        {p.kit?.title && (
                                                            <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{p.kit.title}</div>
                                                        )}
                                                    </td>
                                                    <td>{money(p.rentalAmount ?? p.totalAmount)}</td>
                                                    <td>{money(p.platformCommission)}</td>
                                                    <td>{money(p.buyerFee)}</td>
                                                    <td className="amt">{money(p.sellerPayout)}</td>
                                                    <td style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>{formatDate(p.payoutReleaseAt)}</td>
                                                    <td>
                                                        <span className={`status ${pill.cls}`}>{pill.label}</span>
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        {releasable ? (
                                                            <Button
                                                                size="xs"
                                                                disabled={releaseMutation.isPending}
                                                                onClick={() => setReleaseTarget(p)}
                                                            >
                                                                <Send className="size-3.5" /> Release
                                                            </Button>
                                                        ) : (
                                                            <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                                                                {p.stripeTransferId ? "Transferred" : "—"}
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile cards */}
                        <div className="md:hidden" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>
                            {payouts.length === 0 ? (
                                <p style={{ textAlign: "center", color: "var(--ink-soft)", padding: "32px 0" }}>
                                    No marketplace payouts found.
                                </p>
                            ) : (
                                payouts.map((p) => {
                                    const pill = PAYOUT_PILL[p.payoutStatus] ?? {
                                        label: p.payoutStatus,
                                        cls: "st-pend",
                                    };
                                    return (
                                        <div
                                            key={p.id}
                                            style={{
                                                border: "1px solid var(--line)",
                                                borderRadius: "var(--radius-sm)",
                                                padding: 14,
                                                background: "#fff",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 8,
                                            }}
                                        >
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <span className="oid">#{p.orderNumber ?? p.id.slice(0, 8)}</span>
                                                <span className={`status ${pill.cls}`}>{pill.label}</span>
                                            </div>
                                            <div style={{ fontWeight: 600, fontSize: 13.5 }}>{p.seller?.displayName ?? p.sellerId}</div>
                                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--ink-muted)" }}>
                                                <span>Payout: <b style={{ color: "var(--ink)" }}>{money(p.sellerPayout)}</b></span>
                                                <span>Commission: {money(p.platformCommission)}</span>
                                            </div>
                                            {canRelease(p.payoutStatus) && (
                                                <Button size="xs" disabled={releaseMutation.isPending} onClick={() => setReleaseTarget(p)}>
                                                    <Send className="size-3.5" /> Release Payout
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Release Confirm Dialog */}
            <AlertDialog open={!!releaseTarget} onOpenChange={(open) => !open && setReleaseTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Release payout now?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will immediately transfer <b>{money(releaseTarget?.sellerPayout)}</b> to{" "}
                            <b>{releaseTarget?.seller?.displayName ?? "the seller"}</b> for order{" "}
                            <b>#{releaseTarget?.orderNumber ?? releaseTarget?.id.slice(0, 8)}</b>.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={releaseMutation.isPending}
                            onClick={() => releaseTarget && releaseMutation.mutate(releaseTarget.id)}
                        >
                            {releaseMutation.isPending ? "Releasing…" : "Confirm Release"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
