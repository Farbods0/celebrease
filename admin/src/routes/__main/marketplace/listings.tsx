import { RouteSkeleton } from "@/components/main/route-skeleton";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { resolveImageUrl } from "@/lib/api/base";
import {
    marketplaceApi
    
    
    
} from "@/lib/api/marketplace";
import type {ApiPricingBand, ApiSellerKit, ModerationStatus} from "@/lib/api/marketplace";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, PackageCheck, Truck, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/__main/marketplace/listings")({
    component: ListingReviewPage,
    pendingComponent: RouteSkeleton,
});

const FILTER_TABS: { label: string; value: ModerationStatus | "ALL" }[] = [
    { label: "Pending Review", value: "PENDING_REVIEW" },
    { label: "Approved", value: "APPROVED" },
    { label: "Rejected", value: "REJECTED" },
    { label: "All", value: "ALL" },
];

const MODERATION_PILL: Record<ModerationStatus, { label: string; cls: string }> = {
    DRAFT: { label: "Draft", cls: "st-inspect" },
    PENDING_REVIEW: { label: "Pending Review", cls: "st-pend" },
    APPROVED: { label: "Approved", cls: "st-deliv" },
    REJECTED: { label: "Rejected", cls: "st-cancelled" },
};

function money(v?: number | string | null) {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "$0.00";
}

function inRange(val: number | string | null | undefined, min: number | string, max: number | string) {
    const n = Number(val ?? 0);
    return n >= Number(min) && n <= Number(max);
}

function ListingReviewPage() {
    const queryClient = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<ModerationStatus | "ALL">("PENDING_REVIEW");
    const [rejectTarget, setRejectTarget] = useState<ApiSellerKit | null>(null);
    const [rejectReason, setRejectReason] = useState("");

    const listingsQuery = useQuery({
        queryKey: ["marketplace", "listings", statusFilter],
        queryFn: () => marketplaceApi.listListings(statusFilter),
    });

    const bandsQuery = useQuery({
        queryKey: ["marketplace", "pricing-bands"],
        queryFn: () => marketplaceApi.getPricingBands(),
    });

    const reviewMutation = useMutation({
        mutationFn: ({
            id,
            moderationStatus,
            rejectionReason,
        }: {
            id: string;
            moderationStatus: "APPROVED" | "REJECTED";
            rejectionReason?: string | null;
        }) => marketplaceApi.reviewListing(id, { moderationStatus, rejectionReason }),
        onSuccess: (_data, vars) => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "listings"] });
            toast.success(vars.moderationStatus === "APPROVED" ? "Listing approved" : "Listing rejected");
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to review listing");
        },
    });

    const deliveryMutation = useMutation({
        mutationFn: ({
            id,
            offersLocalDelivery,
            localDeliveryFee,
        }: {
            id: string;
            offersLocalDelivery: boolean;
            localDeliveryFee: number | null;
        }) =>
            marketplaceApi.reviewListing(id, {
                offersLocalDelivery,
                localDeliveryFee: offersLocalDelivery ? localDeliveryFee : null,
                localDeliveryRadiusMiles: offersLocalDelivery ? 25 : null,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["marketplace", "listings"] });
            toast.success("Local delivery settings updated (25-mile flat fee)");
        },
        onError: (err) => {
            toast.error(err instanceof Error ? err.message : "Failed to update local delivery");
        },
    });

    const [deliveryEdits, setDeliveryEdits] = useState<Record<string, { enabled: boolean; fee: string }>>({});

    const bandsByTier = useMemo(() => {
        const map = new Map<string, ApiPricingBand>();
        for (const b of bandsQuery.data ?? []) {
            map.set(b.tier, b);
        }
        return map;
    }, [bandsQuery.data]);

    const listings = listingsQuery.data ?? [];

    const handleRejectConfirm = () => {
        if (!rejectTarget) return;
        const reason = rejectReason.trim();
        if (!reason) {
            toast.error("Please provide a rejection reason");
            return;
        }
        reviewMutation.mutate(
            { id: rejectTarget.id, moderationStatus: "REJECTED", rejectionReason: reason },
            {
                onSuccess: () => {
                    setRejectTarget(null);
                    setRejectReason("");
                },
            },
        );
    };

    return (
        <div className="content">
            <div className="page-head">
                <div>
                    <h1>Listing Review</h1>
                    <div className="sub">Moderate seller kit submissions, verify pricing bands, and check fulfillment options.</div>
                </div>
            </div>

            <div className="panel">
                <div className="panel-head">
                    <h3>Submission queue</h3>
                    <span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>
                        {listingsQuery.isLoading ? "Loading…" : `${listings.length} listings`}
                    </span>
                </div>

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
                    <div className="seg" role="tablist" aria-label="Listing moderation status" style={{ flexWrap: "wrap" }}>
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

                <div className="panel-body">
                    {listingsQuery.isLoading ? (
                        <div style={{ padding: "40px 0", textAlign: "center", color: "var(--ink-soft)" }}>
                            Loading listings…
                        </div>
                    ) : listingsQuery.isError ? (
                        <div style={{ padding: "40px 0", textAlign: "center", color: "var(--red)" }}>
                            Failed to load listings: {listingsQuery.error instanceof Error ? listingsQuery.error.message : "Unknown error"}
                        </div>
                    ) : listings.length === 0 ? (
                        <div style={{ padding: "52px 0", textAlign: "center", color: "var(--ink-soft)" }}>
                            No listings in this queue.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {listings.map((kit) => {
                                const band = bandsByTier.get(kit.tier);
                                const p30Ok = band ? inRange(kit.price30Day, band.min30, band.max30) : true;
                                const p60Ok =
                                    (band ? inRange(kit.price60Day, band.min60, band.max60) : true) &&
                                    Number(kit.price60Day) >= Number(kit.price30Day);
                                const depOk = band ? inRange(kit.deposit, band.minDeposit, band.maxDeposit) : true;
                                const delivOk =
                                    !kit.offersLocalDelivery ||
                                    !band ||
                                    Number(kit.localDeliveryFee ?? 0) <= Number(band.maxLocalDeliveryFee);

                                const allInBand = p30Ok && p60Ok && depOk && delivOk;

                                return (
                                    <div
                                        key={kit.id}
                                        className="rounded-xl border bg-white p-5 shadow-xs flex flex-col lg:flex-row gap-5"
                                    >
                                        {/* Images */}
                                        <div className="flex lg:flex-col gap-2 shrink-0 overflow-x-auto lg:w-40">
                                            {kit.images.length > 0 ? (
                                                <>
                                                    <img
                                                        src={resolveImageUrl(kit.images[0])}
                                                        alt={kit.title || "Kit"}
                                                        className="w-28 h-28 lg:w-40 lg:h-36 rounded-lg object-cover border shrink-0"
                                                    />
                                                    {kit.images.length > 1 && (
                                                        <div className="flex gap-1.5 flex-wrap">
                                                            {kit.images.slice(1, 5).map((img, idx) => (
                                                                <img
                                                                    key={idx}
                                                                    src={resolveImageUrl(img)}
                                                                    alt=""
                                                                    className="w-9 h-9 rounded border object-cover"
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="w-28 h-28 lg:w-40 lg:h-36 rounded-lg border bg-muted/40 flex items-center justify-center text-xs text-muted-foreground">
                                                    No images
                                                </div>
                                            )}
                                        </div>

                                        {/* Details */}
                                        <div className="flex-1 min-w-0 space-y-3">
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <h4 className="text-base font-bold">{kit.title || `${kit.tier} Kit`}</h4>
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                                                            {kit.tier}
                                                        </span>
                                                        {kit.holiday?.name && (
                                                            <span className="text-xs text-muted-foreground">· {kit.holiday.name}</span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground mt-0.5">
                                                        Sold by <b>{kit.seller?.displayName ?? kit.sellerId}</b>
                                                        {kit.seller?.city ? ` · ${kit.seller.city}` : ""}
                                                        {` · Stock: ${kit.sellerStock}`}
                                                    </div>
                                                </div>

                                                {(() => {
                                                    const modPill = MODERATION_PILL[kit.moderationStatus] ?? {
                                                        label: kit.moderationStatus,
                                                        cls: "st-pend",
                                                    };
                                                    return <span className={`status ${modPill.cls}`}>{modPill.label}</span>;
                                                })()}
                                            </div>

                                            {kit.description && (
                                                <p className="text-xs text-muted-foreground leading-relaxed">{kit.description}</p>
                                            )}

                                            {/* Included Items */}
                                            {kit.includedItems.length > 0 && (
                                                <div>
                                                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                                                        Included Items ({kit.includedItems.length})
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {kit.includedItems.map((item, i) => (
                                                            <span
                                                                key={i}
                                                                className="text-xs px-2 py-0.5 rounded-md bg-muted text-foreground"
                                                            >
                                                                {item}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Pricing vs Band */}
                                            <div className="rounded-lg border bg-muted/20 p-3">
                                                <div className="flex items-center justify-between gap-2 mb-2">
                                                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                        Pricing vs {kit.tier} Band
                                                    </span>
                                                    {band && (
                                                        <span
                                                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                                                allInBand ? "text-emerald-700" : "text-rose-700"
                                                            }`}
                                                        >
                                                            {allInBand ? (
                                                                <>
                                                                    <PackageCheck className="size-3.5" /> In Band
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <AlertTriangle className="size-3.5" /> Out of Range
                                                                </>
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                                    <PriceBandCell
                                                        label="30-Day Rental"
                                                        value={money(kit.price30Day)}
                                                        bandText={band ? `${money(band.min30)} – ${money(band.max30)}` : "—"}
                                                        ok={p30Ok}
                                                    />
                                                    <PriceBandCell
                                                        label="60-Day Rental"
                                                        value={money(kit.price60Day)}
                                                        bandText={band ? `${money(band.min60)} – ${money(band.max60)}` : "—"}
                                                        ok={p60Ok}
                                                    />
                                                    <PriceBandCell
                                                        label="Deposit"
                                                        value={money(kit.deposit)}
                                                        bandText={band ? `${money(band.minDeposit)} – ${money(band.maxDeposit)}` : "—"}
                                                        ok={depOk}
                                                    />
                                                </div>
                                            </div>

                                            {/* Fulfillment options */}
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                                    <Truck className="size-3.5" /> Fulfillment:
                                                </span>
                                                {kit.offersShipping && (
                                                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                                                        Shipping ({money(kit.shippingFee)})
                                                    </span>
                                                )}
                                                {kit.offersPickup && (
                                                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                                                        Local Pickup (Free)
                                                    </span>
                                                )}
                                                {kit.offersLocalDelivery && (
                                                    <span
                                                        className={`px-2 py-0.5 rounded font-medium ${
                                                            delivOk ? "bg-purple-50 text-purple-700" : "bg-rose-50 text-rose-700"
                                                        }`}
                                                    >
                                                        Local Delivery ({money(kit.localDeliveryFee)}
                                                        {` · ${kit.localDeliveryRadiusMiles ?? 25}-mi flat`})
                                                        {band ? ` · max ${money(band.maxLocalDeliveryFee)}` : ""}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Optional Local Delivery (25-mi flat fee) Admin Control */}
                                            {(() => {
                                                const edit = deliveryEdits[kit.id] ?? {
                                                    enabled: kit.offersLocalDelivery,
                                                    fee: kit.localDeliveryFee != null ? String(kit.localDeliveryFee) : "15",
                                                };
                                                return (
                                                    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 px-3 py-2 text-xs">
                                                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={edit.enabled}
                                                                onChange={(e) =>
                                                                    setDeliveryEdits((prev) => ({
                                                                        ...prev,
                                                                        [kit.id]: { ...edit, enabled: e.target.checked },
                                                                    }))
                                                                }
                                                                className="accent-primary size-3.5"
                                                            />
                                                            Optional Local Delivery (25-mi flat fee)
                                                        </label>
                                                        {edit.enabled && (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <span className="text-muted-foreground">$</span>
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    step="0.01"
                                                                    aria-label={`Flat 25-mile local delivery fee for ${kit.title ?? kit.id}`}
                                                                    value={edit.fee}
                                                                    onChange={(e) =>
                                                                        setDeliveryEdits((prev) => ({
                                                                            ...prev,
                                                                            [kit.id]: { ...edit, fee: e.target.value },
                                                                        }))
                                                                    }
                                                                    className="h-7 w-20 rounded border bg-background px-2 text-xs"
                                                                />
                                                            </div>
                                                        )}
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-7 px-2.5 text-xs"
                                                            disabled={deliveryMutation.isPending}
                                                            onClick={() => {
                                                                const parsedFee = edit.enabled ? Number(edit.fee || 0) : null;
                                                                if (edit.enabled && (Number.isNaN(parsedFee) || Number(parsedFee) < 0)) {
                                                                    toast.error("Delivery fee must be $0 or greater");
                                                                    return;
                                                                }
                                                                deliveryMutation.mutate({
                                                                    id: kit.id,
                                                                    offersLocalDelivery: edit.enabled,
                                                                    localDeliveryFee: parsedFee,
                                                                });
                                                            }}
                                                        >
                                                            Save Delivery
                                                        </Button>
                                                    </div>
                                                );
                                            })()}

                                            {kit.moderationStatus === "REJECTED" && kit.rejectionReason && (
                                                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                                                    <strong>Rejection reason:</strong> {kit.rejectionReason}
                                                </div>
                                            )}

                                            {/* Actions */}
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {kit.moderationStatus !== "APPROVED" && (
                                                    <Button
                                                        size="sm"
                                                        disabled={reviewMutation.isPending}
                                                        onClick={() =>
                                                            reviewMutation.mutate({
                                                                id: kit.id,
                                                                moderationStatus: "APPROVED",
                                                                rejectionReason: null,
                                                            })
                                                        }
                                                    >
                                                        <CheckCircle2 className="size-4" /> Approve Listing
                                                    </Button>
                                                )}
                                                {kit.moderationStatus !== "REJECTED" && (
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        disabled={reviewMutation.isPending}
                                                        onClick={() => {
                                                            setRejectTarget(kit);
                                                            setRejectReason("");
                                                        }}
                                                    >
                                                        <XCircle className="size-4" /> Reject
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Reject Dialog */}
            <Dialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Reject listing</DialogTitle>
                        <DialogDescription>
                            Explain why <b>{rejectTarget?.title || "this listing"}</b> is being rejected so the seller can fix and resubmit.
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="e.g. Photos are blurry, price is outside tier band, missing item details…"
                        rows={3}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectTarget(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={reviewMutation.isPending || !rejectReason.trim()}
                            onClick={handleRejectConfirm}
                        >
                            {reviewMutation.isPending ? "Rejecting…" : "Confirm Reject"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function PriceBandCell({
    label,
    value,
    bandText,
    ok,
}: {
    label: string;
    value: string;
    bandText: string;
    ok: boolean;
}) {
    return (
        <div
            className={`rounded-md border px-2.5 py-2 ${
                ok ? "border-emerald-200 bg-emerald-50/50" : "border-rose-300 bg-rose-50"
            }`}
        >
            <div className="text-[11px] text-muted-foreground">{label}</div>
            <div className={`text-sm font-bold ${ok ? "text-foreground" : "text-rose-700"}`}>{value}</div>
            <div className="text-[11px] text-muted-foreground">Band: {bandText}</div>
        </div>
    );
}
