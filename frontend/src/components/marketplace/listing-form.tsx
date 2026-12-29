"use client";

import { Spinner } from "@/components/ui/spinner";
import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import {
    createSellerKit,
    getHolidays,
    KitTier,
    SellerKit,
    updateSellerKit,
    uploadSellerImage,
} from "@/lib/api";
import { resolveImageUrl } from "@/lib/api/base";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const TIERS: { value: KitTier; label: string }[] = [
    { value: "STARTER", label: "Starter" },
    { value: "PREMIUM", label: "Premium" },
    { value: "ULTIMATE", label: "Ultimate" },
];

export function ListingForm({ existingKit }: { existingKit?: SellerKit }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const { config } = useMarketplaceConfig();
    const { data: holidaysData, isLoading: holidaysLoading } = useQuery({
        queryKey: ["holidays"],
        queryFn: getHolidays,
    });

    const holidays = holidaysData?.items ?? [];

    const [holidayId, setHolidayId] = useState(existingKit?.holidayId ?? "");
    const [tier, setTier] = useState<KitTier>(existingKit?.tier ?? "STARTER");
    const [title, setTitle] = useState(existingKit?.title ?? "");
    const [description, setDescription] = useState(existingKit?.description ?? "");
    const [includedItems, setIncludedItems] = useState<string[]>(
        existingKit?.includedItems?.length ? existingKit.includedItems : [""],
    );
    const [images, setImages] = useState<string[]>(existingKit?.images ?? []);
    const [uploading, setUploading] = useState(false);

    const [price30, setPrice30] = useState(
        existingKit?.price30Day !== undefined ? String(existingKit.price30Day) : "",
    );
    const [price60, setPrice60] = useState(
        existingKit?.price60Day !== undefined ? String(existingKit.price60Day) : "",
    );
    const [deposit, setDeposit] = useState(
        existingKit?.deposit !== undefined ? String(existingKit.deposit) : "",
    );
    const [sellerStock, setSellerStock] = useState(
        existingKit?.sellerStock !== undefined ? String(existingKit.sellerStock) : "1",
    );

    const [offersShipping, setOffersShipping] = useState(existingKit?.offersShipping ?? true);
    const [shippingFee, setShippingFee] = useState(
        existingKit?.shippingFee != null ? String(existingKit.shippingFee) : "15",
    );
    const [offersPickup, setOffersPickup] = useState(existingKit?.offersPickup ?? false);
    const [offersLocalDelivery, setOffersLocalDelivery] = useState(existingKit?.offersLocalDelivery ?? false);
    const [localDeliveryFee, setLocalDeliveryFee] = useState(
        existingKit?.localDeliveryFee != null ? String(existingKit.localDeliveryFee) : "",
    );
    const [localDeliveryRadiusMiles, setLocalDeliveryRadiusMiles] = useState(
        existingKit?.localDeliveryRadiusMiles != null ? String(existingKit.localDeliveryRadiusMiles) : "15",
    );

    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const band = useMemo(
        () => config?.pricingBands?.find((b) => b.tier === tier) ?? null,
        [config?.pricingBands, tier],
    );
    const maxShippingFee = config?.fees?.maxShippingFee ?? 35;

    const validationErrors = useMemo(() => {
        const errs: Record<string, string> = {};
        const p30 = Number(price30);
        const p60 = Number(price60);
        const dep = Number(deposit);
        const stock = Number(sellerStock);

        if (band) {
            const min30 = Number(band.min30);
            const max30 = Number(band.max30);
            const min60 = Number(band.min60);
            const max60 = Number(band.max60);
            const minDep = Number(band.minDeposit);
            const maxDep = Number(band.maxDeposit);
            const maxLocal = Number(band.maxLocalDeliveryFee);

            if (price30 !== "" && (Number.isNaN(p30) || p30 < min30 || p30 > max30)) {
                errs.price30 = `30-day price for ${tier} must be between $${min30} and $${max30}.`;
            }
            if (price60 !== "" && (Number.isNaN(p60) || p60 < min60 || p60 > max60)) {
                errs.price60 = `60-day price for ${tier} must be between $${min60} and $${max60}.`;
            }
            if (price30 !== "" && price60 !== "" && !Number.isNaN(p30) && !Number.isNaN(p60) && p60 < p30) {
                errs.price60 = "60-day price must be greater than or equal to 30-day price.";
            }
            if (deposit !== "" && (Number.isNaN(dep) || dep < minDep || dep > maxDep)) {
                errs.deposit = `Deposit for ${tier} must be between $${minDep} and $${maxDep}.`;
            }
            if (offersLocalDelivery && localDeliveryFee !== "") {
                const ldf = Number(localDeliveryFee);
                if (Number.isNaN(ldf) || ldf < 0 || ldf > maxLocal) {
                    errs.localDeliveryFee = `Local delivery fee for ${tier} must be $0 – $${maxLocal}.`;
                }
            }
        }

        if (offersShipping && shippingFee !== "") {
            const sf = Number(shippingFee);
            if (Number.isNaN(sf) || sf < 0 || sf > maxShippingFee) {
                errs.shippingFee = `Shipping fee must be between $0 and $${maxShippingFee}.`;
            }
        }

        if (sellerStock !== "" && (!Number.isInteger(stock) || stock < 1)) {
            errs.sellerStock = "Stock must be at least 1.";
        }

        if (offersLocalDelivery && localDeliveryRadiusMiles !== "") {
            const rad = Number(localDeliveryRadiusMiles);
            if (Number.isNaN(rad) || rad < 1) {
                errs.localDeliveryRadiusMiles = "Radius must be at least 1 mile.";
            }
        }

        if (!offersShipping && !offersPickup && !offersLocalDelivery) {
            errs.fulfillment = "Select at least one fulfillment option.";
        }

        return errs;
    }, [band, tier, price30, price60, deposit, sellerStock, offersShipping, shippingFee, maxShippingFee, offersPickup, offersLocalDelivery, localDeliveryFee, localDeliveryRadiusMiles]);

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        setUploading(true);
        try {
            const uploaded: string[] = [];
            for (const file of Array.from(files)) {
                const url = await uploadSellerImage(file);
                uploaded.push(url);
            }
            setImages((prev) => [...prev, ...uploaded]);
            toast.success(`Uploaded ${uploaded.length} image${uploaded.length > 1 ? "s" : ""}`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to upload image");
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    const focusFirstInvalid = (formEl: HTMLFormElement) => {
        const target = formEl.querySelector<HTMLElement>(
            'select:not([disabled]), input:not([type="file"]):not([disabled]), textarea:not([disabled])',
        );
        target?.focus();
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        setFormError(null);
        if (!holidayId) {
            const msg = "Please select a holiday.";
            setFormError(msg);
            toast.error(msg);
            focusFirstInvalid(formEl);
            return;
        }
        if (!title.trim() || !description.trim()) {
            const msg = "Please enter a title and description.";
            setFormError(msg);
            toast.error(msg);
            formEl.querySelector<HTMLElement>('input[placeholder*="Winter" i], input:not([type="file"])')?.focus();
            return;
        }
        if (images.length === 0) {
            const msg = "Please upload at least one product image.";
            setFormError(msg);
            toast.error(msg);
            return;
        }
        const cleanedItems = includedItems.map((s) => s.trim()).filter(Boolean);
        if (cleanedItems.length === 0) {
            const msg = "Please add at least one included item.";
            setFormError(msg);
            toast.error(msg);
            formEl.querySelector<HTMLElement>('input[aria-label="Included item 1"]')?.focus();
            return;
        }
        if (Object.keys(validationErrors).length > 0) {
            const msg = Object.values(validationErrors)[0];
            setFormError(msg);
            toast.error(msg);
            return;
        }

        const payload = {
            holidayId,
            tier,
            title: title.trim(),
            description: description.trim(),
            includedItems: cleanedItems,
            images,
            price30Day: Number(price30),
            price60Day: Number(price60),
            deposit: Number(deposit),
            sellerStock: Number(sellerStock),
            offersShipping,
            offersPickup,
            offersLocalDelivery,
            shippingFee: offersShipping ? Number(shippingFee || 0) : null,
            localDeliveryFee: offersLocalDelivery ? Number(localDeliveryFee || 0) : null,
            localDeliveryRadiusMiles: offersLocalDelivery ? Number(localDeliveryRadiusMiles || 15) : null,
        };

        setSubmitting(true);
        try {
            if (existingKit) {
                await updateSellerKit(existingKit.id, payload);
                toast.success("Listing updated!");
            } else {
                await createSellerKit(payload);
                toast.success("Listing created as draft!");
            }
            await queryClient.invalidateQueries({ queryKey: ["seller", "kits"] });
            router.push("/sell/dashboard?tab=listings");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to save listing");
        } finally {
            setSubmitting(false);
        }
    };

    if (holidaysLoading) {
        return (
            <div className="flex justify-center py-20">
                <Spinner className="size-8 stroke-primary" />
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {existingKit?.moderationStatus === "APPROVED" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 text-sm text-amber-900 dark:text-amber-200">
                    Note: Editing price or content of an approved listing will send it back to <strong>Pending Review</strong>.
                </div>
            )}

            {/* Holiday & Tier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                    <label htmlFor="lf-holiday" className="text-sm font-semibold">Holiday *</label>
                    <select
                        id="lf-holiday"
                        required
                        value={holidayId}
                        onChange={(e) => setHolidayId(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                    >
                        <option value="">Select a holiday…</option>
                        {holidays.map((h) => (
                            <option key={h.id} value={h.id}>{h.name}</option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="lf-tier" className="text-sm font-semibold">Tier *</label>
                    <select
                        id="lf-tier"
                        value={tier}
                        onChange={(e) => setTier(e.target.value as KitTier)}
                        className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                    >
                        {TIERS.map((t) => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Title & Description */}
            <div className="space-y-1.5">
                <label htmlFor="lf-title" className="text-sm font-semibold">Listing Title *</label>
                <input
                    id="lf-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Cozy Nordic Christmas Mantle & Table Kit"
                    className="w-full h-11 px-3.5 rounded-xl border bg-background text-sm"
                />
            </div>

            <div className="space-y-1.5">
                <label htmlFor="lf-desc" className="text-sm font-semibold">Description *</label>
                <textarea
                    id="lf-desc"
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the style, materials, colors, and setup tips..."
                    className="w-full p-3.5 rounded-xl border bg-background text-sm"
                />
            </div>

            {/* Included Items */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold">Included Items *</label>
                    <button
                        type="button"
                        onClick={() => setIncludedItems((prev) => [...prev, ""])}
                        className="text-xs font-semibold text-primary hover:underline"
                    >
                        + Add Item
                    </button>
                </div>
                <div className="space-y-2">
                    {includedItems.map((item, idx) => (
                        <div key={idx} className="flex gap-2">
                            <input
                                value={item}
                                aria-label={`Included item ${idx + 1}`}
                                onChange={(e) => {
                                    const next = [...includedItems];
                                    next[idx] = e.target.value;
                                    setIncludedItems(next);
                                }}
                                placeholder={`Item ${idx + 1} (e.g. 6ft pre-lit garland)`}
                                className="flex-1 h-10 px-3 rounded-xl border bg-background text-sm"
                            />
                            {includedItems.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => setIncludedItems((prev) => prev.filter((_, i) => i !== idx))}
                                    className="px-3 h-10 rounded-xl border text-xs font-semibold text-destructive hover:bg-destructive/10"
                                >
                                    Remove
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Images */}
            <div className="space-y-2">
                <label className="text-sm font-semibold block">Photos *</label>
                <div className="flex flex-wrap gap-3">
                    {images.map((url, idx) => (
                        <div key={idx} className="relative size-24 rounded-xl overflow-hidden border bg-muted group">
                            <img src={resolveImageUrl(url)} alt={`Listing photo ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                                type="button"
                                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                                className="absolute top-1 right-1 size-6 rounded-full bg-black/75 text-white text-xs flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                aria-label={`Remove photo ${idx + 1}`}
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                    <label className="size-24 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-xs text-muted-foreground cursor-pointer hover:border-primary hover:text-primary transition-colors">
                        <span>{uploading ? "Uploading…" : "+ Upload"}</span>
                        <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploading}
                            onChange={handleImageUpload}
                            className="hidden"
                        />
                    </label>
                </div>
            </div>

            {/* Pricing & Stock */}
            <div className="rounded-2xl border p-5 space-y-4 bg-muted/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold">Pricing &amp; Inventory</h2>
                    {band && (
                        <span className="text-xs text-muted-foreground">
                            Allowed for {tier}: 30d (${Number(band.min30)}–${Number(band.max30)}), 60d (${Number(band.min60)}–${Number(band.max60)}), Deposit (${Number(band.minDeposit)}–${Number(band.maxDeposit)})
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="space-y-1">
                        <label htmlFor="lf-p30" className="text-xs font-semibold">
                            30-Day Price ($) * {band ? `(${Number(band.min30)}–${Number(band.max30)})` : ""}
                        </label>
                        <input
                            id="lf-p30"
                            type="number"
                            step="0.01"
                            required
                            value={price30}
                            onChange={(e) => setPrice30(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                        />
                        {validationErrors.price30 && <p className="text-xs text-destructive">{validationErrors.price30}</p>}
                    </div>

                    <div className="space-y-1">
                        <label htmlFor="lf-p60" className="text-xs font-semibold">
                            60-Day Price ($) * {band ? `(${Number(band.min60)}–${Number(band.max60)})` : ""}
                        </label>
                        <input
                            id="lf-p60"
                            type="number"
                            step="0.01"
                            required
                            value={price60}
                            onChange={(e) => setPrice60(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                        />
                        {validationErrors.price60 && <p className="text-xs text-destructive">{validationErrors.price60}</p>}
                    </div>

                    <div className="space-y-1">
                        <label htmlFor="lf-dep" className="text-xs font-semibold">
                            Deposit ($) * {band ? `(${Number(band.minDeposit)}–${Number(band.maxDeposit)})` : ""}
                        </label>
                        <input
                            id="lf-dep"
                            type="number"
                            step="0.01"
                            required
                            value={deposit}
                            onChange={(e) => setDeposit(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                        />
                        {validationErrors.deposit && <p className="text-xs text-destructive">{validationErrors.deposit}</p>}
                    </div>

                    <div className="space-y-1">
                        <label htmlFor="lf-stock" className="text-xs font-semibold">Stock Qty *</label>
                        <input
                            id="lf-stock"
                            type="number"
                            min={1}
                            required
                            value={sellerStock}
                            onChange={(e) => setSellerStock(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                        />
                        {validationErrors.sellerStock && <p className="text-xs text-destructive">{validationErrors.sellerStock}</p>}
                    </div>
                </div>
            </div>

            {/* Fulfillment */}
            <div className="rounded-2xl border p-5 space-y-4 bg-muted/20">
                <h2 className="text-base font-bold">Fulfillment Options</h2>
                {validationErrors.fulfillment && <p className="text-xs text-destructive">{validationErrors.fulfillment}</p>}

                <div className="space-y-3">
                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={offersShipping}
                            onChange={(e) => setOffersShipping(e.target.checked)}
                            className="accent-primary size-4"
                        />
                        Offer Seller Shipping
                    </label>
                    {offersShipping && (
                        <div className="pl-6 max-w-xs space-y-1">
                            <label htmlFor="lf-sf" className="text-xs font-semibold">
                                Shipping Fee ($) (max ${maxShippingFee})
                            </label>
                            <input
                                id="lf-sf"
                                type="number"
                                step="0.01"
                                min={0}
                                max={maxShippingFee}
                                value={shippingFee}
                                onChange={(e) => setShippingFee(e.target.value)}
                                className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                            />
                            {validationErrors.shippingFee && <p className="text-xs text-destructive">{validationErrors.shippingFee}</p>}
                        </div>
                    )}

                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={offersPickup}
                            onChange={(e) => setOffersPickup(e.target.checked)}
                            className="accent-primary size-4"
                        />
                        Offer Local Pickup (Free)
                    </label>

                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={offersLocalDelivery}
                            onChange={(e) => setOffersLocalDelivery(e.target.checked)}
                            className="accent-primary size-4"
                        />
                        Offer Local Delivery
                    </label>
                    {offersLocalDelivery && (
                        <div className="pl-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                            <div className="space-y-1">
                                <label htmlFor="lf-ldf" className="text-xs font-semibold">
                                    Delivery Fee ($) {band ? `(max $${Number(band.maxLocalDeliveryFee)})` : ""}
                                </label>
                                <input
                                    id="lf-ldf"
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    value={localDeliveryFee}
                                    onChange={(e) => setLocalDeliveryFee(e.target.value)}
                                    className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                                />
                                {validationErrors.localDeliveryFee && <p className="text-xs text-destructive">{validationErrors.localDeliveryFee}</p>}
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="lf-ldr" className="text-xs font-semibold">Radius (miles)</label>
                                <input
                                    id="lf-ldr"
                                    type="number"
                                    min={1}
                                    value={localDeliveryRadiusMiles}
                                    onChange={(e) => setLocalDeliveryRadiusMiles(e.target.value)}
                                    className="w-full h-10 px-3 rounded-xl border bg-background text-sm"
                                />
                                {validationErrors.localDeliveryRadiusMiles && <p className="text-xs text-destructive">{validationErrors.localDeliveryRadiusMiles}</p>}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {formError && (
                <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {formError}
                </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
                <Link
                    href="/sell/dashboard?tab=listings"
                    className="px-5 h-11 rounded-full border flex items-center text-sm font-semibold hover:bg-muted"
                >
                    Cancel
                </Link>
                <button
                    type="submit"
                    disabled={submitting || uploading}
                    className="px-7 h-11 rounded-full text-sm font-bold text-white disabled:opacity-50"
                    style={{ background: "linear-gradient(to right, #9B2FC9, #DC0075)" }}
                >
                    {submitting ? "Saving…" : existingKit ? "Save Changes" : "Create Listing"}
                </button>
            </div>
        </form>
    );
}
