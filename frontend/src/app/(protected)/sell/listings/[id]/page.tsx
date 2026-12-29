"use client";

import { ListingForm } from "@/components/marketplace/listing-form";
import { MarketplaceGate } from "@/components/marketplace/marketplace-gate";
import { Spinner } from "@/components/ui/spinner";
import { getSellerKitById } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

function EditListingContent() {
    const params = useParams<{ id: string }>();
    const kitId = params?.id;

    const { data: kit, isLoading, isError } = useQuery({
        queryKey: ["seller", "kit", kitId],
        queryFn: () => getSellerKitById(kitId),
        enabled: !!kitId,
    });

    if (isLoading) {
        return (
            <div className="flex justify-center py-24">
                <Spinner className="size-8 stroke-primary" />
            </div>
        );
    }

    if (isError || !kit) {
        return (
            <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10">
                <div className="rounded-2xl border p-8 bg-destructive/5 space-y-3">
                    <h1 className="text-xl font-bold">Listing Not Found</h1>
                    <Link href="/sell/dashboard?tab=listings" className="text-sm font-semibold text-primary hover:underline">
                        ← Back to Dashboard
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
            <div>
                <Link href="/sell/dashboard?tab=listings" className="text-xs font-semibold text-primary hover:underline">
                    ← Back to Dashboard
                </Link>
                <h1 className="text-3xl font-bold mt-1" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                    Edit Listing
                </h1>
            </div>
            <div className="rounded-[24px] border bg-card p-6 sm:p-8 shadow-sm">
                <ListingForm existingKit={kit} />
            </div>
        </main>
    );
}

export default function EditSellerListingPage() {
    return (
        <MarketplaceGate>
            <EditListingContent />
        </MarketplaceGate>
    );
}
