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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { resolveImageUrl } from "@/lib/api/base";
import {
    marketplaceApi
    
    
} from "@/lib/api/marketplace";
import type {ApiSeller, SellerStatus} from "@/lib/api/marketplace";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Eye, MapPin, Phone, ShieldAlert, Store, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/__main/marketplace/sellers")({
    component: SellersPage,
    pendingComponent: RouteSkeleton,
});

const STATUS_TABS: { label: string; value: SellerStatus | "ALL" }[] = [
    { label: "All", value: "ALL" },
    { label: "Pending", value: "PENDING" },
    { label: "Approved", value: "APPROVED" },
    { label: "Rejected", value: "REJECTED" },
    { label: "Suspended", value: "SUSPENDED" },
];

const STATUS_PILL: Record<SellerStatus, { label: string; cls: string }> = {
    PENDING: { label: "Pending", cls: "st-pend" },
    APPROVED: { label: "Approved", cls: "st-deliv" },
    REJECTED: { label: "Rejected", cls: "st-cancelled" },
    SUSPENDED: { label: "Suspended", cls: "st-return-in-transit" },
};

const MODERATION_PILL: Record<string, { label: string; cls: string }> = {
    DRAFT: { label: "Draft", cls: "st-inspect" },
    PENDING_REVIEW: { label: "Pending Review", cls: "st-pend" },
    APPROVED: { label: "Approved", cls: "st-deliv" },
    REJECTED: { label: "Rejected", cls: "st-cancelled" },
};

function formatCurrency(val?: number | string | null) {
    const n = Number(val ?? 0);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "$0.00";
}

function SellersPage() {
    const queryClient = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<SellerStatus | "ALL">("ALL");
    const [search, setSearch] = useState("");
    const [selectedSellerId, setSelectedSellerId] = useState<string | null>(null);

    // Action modals
    const [rejectTarget, setRejectTarget] = useState<ApiSeller | null>(null);
    const [rejectReason, setRejectReason] = useState("");
    const [suspendTarget, setSuspendTarget] = useState<ApiSeller | null>(null);

    const sellersQuery = useQuery({
        queryKey: ["marketplace", "sellers", statusFilter],
        queryFn: () => marketplaceApi.listSellers(statusFilter),
    });

    const detailQuery = useQuery({
        queryKey: ["marketplace", "seller", selectedSellerId],
        queryFn: () => marketplaceApi.getSeller(selectedSellerId!),
        enabled: !!selectedSellerId,
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof marketplaceApi.updateSeller>[1] }) =>
            marketplaceApi.updateSeller(id, payload),
        onSuccess: (_data, vars) => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "sellers"] });
            queryClient.invalidateQueries({ queryKey: ["marketplace", "seller", vars.id] });
            toast.success("Seller updated");
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to update seller");
        },
    });

    const sellers = sellersQuery.data ?? [];

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return sellers;
        return sellers.filter((s) =>
            [s.displayName, s.businessName, s.city, s.state, s.postalCode, s.slug, s.user?.email]
                .filter(Boolean)
                .some((v) => String(v).toLowerCase().includes(q)),
        );
    }, [sellers, search]);

    const counts = useMemo(() => {
        return {
            total: sellers.length,
            pending: sellers.filter((s) => s.status === "PENDING").length,
            approved: sellers.filter((s) => s.status === "APPROVED").length,
            suspended: sellers.filter((s) => s.status === "SUSPENDED").length,
        };
    }, [sellers]);

    const handleApprove = (seller: ApiSeller) => {
        updateMutation.mutate({
            id: seller.id,
            payload: { status: "APPROVED", rejectionReason: null },
        });
    };

    const handleRejectConfirm = () => {
        if (!rejectTarget) return;
        const reason = rejectReason.trim();
        if (!reason) {
            toast.error("Please provide a rejection reason");
            return;
        }
        updateMutation.mutate(
            {
                id: rejectTarget.id,
                payload: { status: "REJECTED", rejectionReason: reason },
            },
            {
                onSuccess: () => {
                    setRejectTarget(null);
                    setRejectReason("");
                },
            },
        );
    };

    const handleSuspendConfirm = () => {
        if (!suspendTarget) return;
        updateMutation.mutate(
            {
                id: suspendTarget.id,
                payload: { status: "SUSPENDED" },
            },
            {
                onSuccess: () => setSuspendTarget(null),
            },
        );
    };

    return (
        <div className="content">
            <div className="page-head">
                <div>
                    <h1>Sellers</h1>
                    <div className="sub">Review seller applications, manage statuses, and configure commission overrides.</div>
                </div>
            </div>

            {/* KPI strip */}
            <div className="kpis">
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Loaded Sellers</span>
                        <span className="ic" style={{ background: "var(--blue-bg)", color: "var(--blue)" }}>
                            <Store className="size-4" />
                        </span>
                    </div>
                    <div className="val">{counts.total}</div>
                    <span className="delta up"><span className="muted">Current view</span></span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Pending Review</span>
                        <span className="ic" style={{ background: "var(--amber-bg)", color: "var(--amber)" }}>⏳</span>
                    </div>
                    <div className="val">{counts.pending}</div>
                    <span className="delta up" style={{ color: "var(--amber)" }}>Awaiting decision</span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Approved</span>
                        <span className="ic" style={{ background: "var(--green-bg)", color: "var(--green)" }}>✓</span>
                    </div>
                    <div className="val">{counts.approved}</div>
                    <span className="delta up"><span className="muted">Active on marketplace</span></span>
                </div>
                <div className="kpi">
                    <div className="top">
                        <span className="lbl">Suspended</span>
                        <span className="ic" style={{ background: "var(--red-bg)", color: "var(--red)" }}>!</span>
                    </div>
                    <div className="val">{counts.suspended}</div>
                    <span className="delta down"><span className="muted">Restricted</span></span>
                </div>
            </div>

            {/* Panel */}
            <div className="panel">
                <div className="panel-head">
                    <h3>Seller directory</h3>
                    <span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>
                        {sellersQuery.isLoading ? "Loading…" : `${filtered.length} sellers`}
                    </span>
                </div>

                {/* Filters */}
                <div
                    style={{
                        padding: "14px 20px",
                        borderBottom: "1px solid var(--line)",
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        background: "#fff",
                    }}
                >
                    <div className="seg" role="tablist" aria-label="Seller status filter" style={{ flexWrap: "wrap" }}>
                        {STATUS_TABS.map((t) => (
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

                    <div className="search" style={{ marginLeft: 0, maxWidth: 340 }}>
                        <span>⌕</span>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, business, city, ZIP, email…"
                            aria-label="Search sellers"
                        />
                    </div>
                </div>

                {sellersQuery.isError ? (
                    <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--red)" }}>
                        Failed to load sellers: {sellersQuery.error instanceof Error ? sellersQuery.error.message : "Unknown error"}
                    </div>
                ) : (
                    <>
                        {/* Desktop table */}
                        <div className="hidden md:block" style={{ overflowX: "auto" }}>
                            <table>
                                <thead>
                                    <tr>
                                        <th>Seller</th>
                                        <th>Type</th>
                                        <th>Location</th>
                                        <th>Stripe</th>
                                        <th>Orders</th>
                                        <th>Commission</th>
                                        <th>Status</th>
                                        <th style={{ textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sellersQuery.isLoading ? (
                                        <tr>
                                            <td colSpan={8} style={{ textAlign: "center", padding: 36, color: "var(--ink-soft)" }}>
                                                Loading sellers…
                                            </td>
                                        </tr>
                                    ) : filtered.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} style={{ textAlign: "center", padding: 48, color: "var(--ink-soft)" }}>
                                                No sellers match this filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        filtered.map((s) => {
                                            const pill = STATUS_PILL[s.status];
                                            const overridePct =
                                                s.commissionOverride != null && s.commissionOverride !== ""
                                                    ? `${(Number(s.commissionOverride) * 100).toFixed(1)}%`
                                                    : "Default";
                                            return (
                                                <tr key={s.id}>
                                                    <td>
                                                        <div className="cust">
                                                            <div className="av" style={{ overflow: "hidden" }}>
                                                                {s.logo ? (
                                                                    <img
                                                                        src={resolveImageUrl(s.logo)}
                                                                        alt={s.displayName}
                                                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                                                    />
                                                                ) : (
                                                                    s.displayName.slice(0, 2).toUpperCase()
                                                                )}
                                                            </div>
                                                            <div>
                                                                <div className="nm">{s.displayName}</div>
                                                                <div className="em">
                                                                    {s.businessName ? `${s.businessName} · ` : ""}/{s.slug}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-muted)" }}>
                                                            {s.type === "BUSINESS" ? "Business" : "Individual"}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: 13 }}>{s.city}, {s.state}</div>
                                                        <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>ZIP {s.postalCode}</div>
                                                    </td>
                                                    <td>
                                                        <span className={`status ${s.payoutsEnabled ? "st-deliv" : "st-pend"}`}>
                                                            {s.payoutsEnabled ? "Ready" : s.stripeAccountId ? "Onboarding" : "Not connected"}
                                                        </span>
                                                    </td>
                                                    <td className="amt">{s.completedOrders}</td>
                                                    <td>{overridePct}</td>
                                                    <td>
                                                        <span className={`status ${pill.cls}`}>{pill.label}</span>
                                                    </td>
                                                    <td style={{ textAlign: "right" }}>
                                                        <div style={{ display: "inline-flex", gap: 6 }}>
                                                            <Button
                                                                size="xs"
                                                                variant="outline"
                                                                onClick={() => setSelectedSellerId(s.id)}
                                                            >
                                                                <Eye className="size-3.5" /> View
                                                            </Button>
                                                            {s.status === "PENDING" && (
                                                                <>
                                                                    <Button
                                                                        size="xs"
                                                                        variant="default"
                                                                        disabled={updateMutation.isPending}
                                                                        onClick={() => handleApprove(s)}
                                                                    >
                                                                        Approve
                                                                    </Button>
                                                                    <Button
                                                                        size="xs"
                                                                        variant="destructive"
                                                                        disabled={updateMutation.isPending}
                                                                        onClick={() => {
                                                                            setRejectTarget(s);
                                                                            setRejectReason("");
                                                                        }}
                                                                    >
                                                                        Reject
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </div>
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
                            {filtered.length === 0 ? (
                                <p style={{ textAlign: "center", color: "var(--ink-soft)", padding: "32px 0" }}>
                                    No sellers match this filter.
                                </p>
                            ) : (
                                filtered.map((s) => {
                                    const pill = STATUS_PILL[s.status];
                                    return (
                                        <div
                                            key={s.id}
                                            style={{
                                                border: "1px solid var(--line)",
                                                borderRadius: "var(--radius-sm)",
                                                padding: 14,
                                                background: "#fff",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 10,
                                            }}
                                        >
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: 14 }}>{s.displayName}</div>
                                                    <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                                                        {s.city}, {s.state} {s.postalCode} · {s.type}
                                                    </div>
                                                </div>
                                                <span className={`status ${pill.cls}`}>{pill.label}</span>
                                            </div>
                                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--ink-muted)" }}>
                                                <span>Orders: <b>{s.completedOrders}</b></span>
                                                <span>Stripe: <b>{s.payoutsEnabled ? "Ready" : s.stripeAccountId ? "Onboarding" : "Not connected"}</b></span>
                                            </div>
                                            <div style={{ display: "flex", gap: 8 }}>
                                                <Button size="xs" variant="outline" className="flex-1" onClick={() => setSelectedSellerId(s.id)}>
                                                    View details
                                                </Button>
                                                {s.status === "PENDING" && (
                                                    <>
                                                        <Button
                                                            size="xs"
                                                            className="flex-1"
                                                            disabled={updateMutation.isPending}
                                                            onClick={() => handleApprove(s)}
                                                        >
                                                            Approve
                                                        </Button>
                                                        <Button
                                                            size="xs"
                                                            variant="destructive"
                                                            className="flex-1"
                                                            disabled={updateMutation.isPending}
                                                            onClick={() => {
                                                                setRejectTarget(s);
                                                                setRejectReason("");
                                                            }}
                                                        >
                                                            Reject
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Seller Detail Drawer */}
            <Sheet open={!!selectedSellerId} onOpenChange={(open) => !open && setSelectedSellerId(null)}>
                <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto p-0">
                    {detailQuery.isLoading ? (
                        <div className="p-6 text-sm text-muted-foreground">Loading seller profile…</div>
                    ) : detailQuery.isError || !detailQuery.data ? (
                        <div className="p-6 text-sm text-destructive">Failed to load seller details.</div>
                    ) : (
                        <SellerDetailContent
                            seller={detailQuery.data}
                            isUpdating={updateMutation.isPending}
                            onApprove={() => handleApprove(detailQuery.data)}
                            onReject={() => {
                                setRejectTarget(detailQuery.data);
                                setRejectReason(detailQuery.data.rejectionReason ?? "");
                            }}
                            onSuspend={() => setSuspendTarget(detailQuery.data)}
                            onReinstate={() => handleApprove(detailQuery.data)}
                            onSaveCommission={(val) =>
                                updateMutation.mutate({
                                    id: detailQuery.data.id,
                                    payload: { commissionOverride: val },
                                })
                            }
                        />
                    )}
                </SheetContent>
            </Sheet>

            {/* Reject Reason Dialog */}
            <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Reject seller application</DialogTitle>
                        <DialogDescription>
                            Provide a reason for rejecting <b>{rejectTarget?.displayName}</b>. This will be recorded on their profile.
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="e.g. Service area outside active regions, incomplete business details…"
                        rows={3}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectTarget(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={updateMutation.isPending || !rejectReason.trim()}
                            onClick={handleRejectConfirm}
                        >
                            {updateMutation.isPending ? "Rejecting…" : "Confirm Reject"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Suspend Confirm */}
            <AlertDialog open={!!suspendTarget} onOpenChange={(open) => !open && setSuspendTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Suspend seller?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Suspending <b>{suspendTarget?.displayName}</b> will hide their listings from the marketplace and block new bookings until reinstated.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction disabled={updateMutation.isPending} onClick={handleSuspendConfirm}>
                            {updateMutation.isPending ? "Suspending…" : "Suspend Seller"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function SellerDetailContent({
    seller,
    isUpdating,
    onApprove,
    onReject,
    onSuspend,
    onReinstate,
    onSaveCommission,
}: {
    seller: ApiSeller;
    isUpdating: boolean;
    onApprove: () => void;
    onReject: () => void;
    onSuspend: () => void;
    onReinstate: () => void;
    onSaveCommission: (val: number | null) => void;
}) {
    const initialPct =
        seller.commissionOverride != null && seller.commissionOverride !== ""
            ? String(Math.round(Number(seller.commissionOverride) * 10000) / 100)
            : "";
    const [commissionPct, setCommissionPct] = useState(initialPct);

    useEffect(() => {
        setCommissionPct(initialPct);
    }, [seller.id, initialPct]);

    const pill = STATUS_PILL[seller.status];
    const kits = seller.kits ?? [];

    const handleCommissionSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (commissionPct.trim() === "") {
            onSaveCommission(null);
            return;
        }
        const n = Number(commissionPct);
        if (!Number.isFinite(n) || n < 0 || n > 100) {
            toast.error("Commission override must be between 0% and 100%");
            return;
        }
        onSaveCommission(n / 100);
    };

    return (
        <div className="flex flex-col h-full">
            <SheetHeader>
                <div className="flex items-center justify-between gap-2 pr-8">
                    <SheetTitle className="text-lg">{seller.displayName}</SheetTitle>
                    <span className={`status ${pill.cls}`}>{pill.label}</span>
                </div>
                <SheetDescription>
                    {seller.type === "BUSINESS" ? seller.businessName || "Business Seller" : "Individual Seller"} · /{seller.slug}
                </SheetDescription>
            </SheetHeader>

            <div className="p-5 space-y-6 flex-1">
                {/* Rejection reason banner */}
                {seller.status === "REJECTED" && seller.rejectionReason && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                        <strong>Rejection reason:</strong> {seller.rejectionReason}
                    </div>
                )}

                {/* Profile Info */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Profile</h4>
                    <div className="rounded-lg border p-3.5 space-y-2 text-sm bg-muted/20">
                        {seller.bio && <p className="text-muted-foreground text-xs leading-relaxed">{seller.bio}</p>}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <MapPin className="size-3.5 shrink-0" />
                                <span>{seller.city}, {seller.state} {seller.postalCode}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Phone className="size-3.5 shrink-0" />
                                <span>{seller.phone}</span>
                            </div>
                            {seller.user?.email && (
                                <div className="col-span-full text-muted-foreground">
                                    Email: <span className="text-foreground font-medium">{seller.user.email}</span>
                                </div>
                            )}
                            <div className="col-span-full text-muted-foreground">
                                Stripe Connect:{" "}
                                <span className="text-foreground font-medium">
                                    {seller.payoutsEnabled
                                        ? `Enabled (${seller.stripeAccountId})`
                                        : seller.stripeAccountId
                                          ? `Pending verification (${seller.stripeAccountId})`
                                          : "Not connected"}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Stats</h4>
                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-lg border p-3 bg-card">
                            <div className="text-[11px] uppercase text-muted-foreground font-semibold">Completed Orders</div>
                            <div className="text-lg font-bold mt-0.5">{seller.stats?.completedOrders ?? seller.completedOrders}</div>
                        </div>
                        <div className="rounded-lg border p-3 bg-card">
                            <div className="text-[11px] uppercase text-muted-foreground font-semibold">Kits</div>
                            <div className="text-lg font-bold mt-0.5">{seller.stats?.totalKits ?? kits.length}</div>
                        </div>
                        <div className="rounded-lg border p-3 bg-card">
                            <div className="text-[11px] uppercase text-muted-foreground font-semibold">Total Payouts</div>
                            <div className="text-lg font-bold mt-0.5">{formatCurrency(seller.stats?.totalPayouts)}</div>
                        </div>
                    </div>
                </div>

                {/* Commission Override */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Commission Override</h4>
                    <form onSubmit={handleCommissionSubmit} className="flex items-center gap-2">
                        <div className="relative flex-1">
                            <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max="100"
                                value={commissionPct}
                                onChange={(e) => setCommissionPct(e.target.value)}
                                placeholder="Leave blank for platform default"
                                className="pr-8"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">%</span>
                        </div>
                        <Button type="submit" size="sm" variant="outline" disabled={isUpdating}>
                            Save
                        </Button>
                    </form>
                    <p className="text-[11.5px] text-muted-foreground">
                        Overrides the global seller commission % for this seller only. Clear and save to revert to default.
                    </p>
                </div>

                {/* Seller Kits */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Listings ({kits.length})
                    </h4>
                    {kits.length === 0 ? (
                        <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                            No kits created by this seller yet.
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {kits.map((k) => {
                                const modPill = MODERATION_PILL[k.moderationStatus] ?? {
                                    label: k.moderationStatus,
                                    cls: "st-pend",
                                };
                                return (
                                    <div key={k.id} className="rounded-lg border p-3 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-sm font-semibold truncate">{k.title || `${k.tier} Kit`}</div>
                                            <div className="text-xs text-muted-foreground">
                                                {k.holiday?.name ? `${k.holiday.name} · ` : ""}
                                                {k.tier} · 30d {formatCurrency(k.price30Day)} / 60d {formatCurrency(k.price60Day)}
                                            </div>
                                        </div>
                                        <span className={`status ${modPill.cls}`}>
                                            {modPill.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="pt-4 border-t flex flex-wrap gap-2">
                    {seller.status === "PENDING" && (
                        <>
                            <Button onClick={onApprove} disabled={isUpdating} className="flex-1">
                                <CheckCircle2 className="size-4" /> Approve Seller
                            </Button>
                            <Button variant="destructive" onClick={onReject} disabled={isUpdating} className="flex-1">
                                <XCircle className="size-4" /> Reject
                            </Button>
                        </>
                    )}
                    {seller.status === "APPROVED" && (
                        <Button variant="destructive" onClick={onSuspend} disabled={isUpdating} className="w-full">
                            <ShieldAlert className="size-4" /> Suspend Seller
                        </Button>
                    )}
                    {seller.status === "SUSPENDED" && (
                        <>
                            <Button onClick={onReinstate} disabled={isUpdating} className="flex-1">
                                <CheckCircle2 className="size-4" /> Reinstate Seller
                            </Button>
                            <Button variant="destructive" onClick={onReject} disabled={isUpdating} className="flex-1">
                                <XCircle className="size-4" /> Reject
                            </Button>
                        </>
                    )}
                    {seller.status === "REJECTED" && (
                        <Button onClick={onApprove} disabled={isUpdating} className="w-full">
                            <CheckCircle2 className="size-4" /> Approve Seller
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
