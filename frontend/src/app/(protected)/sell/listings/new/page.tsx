"use client";

import { ListingForm } from "@/components/marketplace/listing-form";
import { MarketplaceGate } from "@/components/marketplace/marketplace-gate";
import Link from "next/link";

export default function NewSellerListingPage() {
    return (
        <MarketplaceGate>
            <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <Link href="/sell/dashboard?tab=listings" className="text-xs font-semibold text-primary hover:underline">
                            ← Back to Dashboard
                        </Link>
                        <h1 className="text-3xl font-bold mt-1" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                            Create New Listing
                        </h1>
                    </div>
                </div>
                <div className="rounded-[24px] border bg-card p-6 sm:p-8 shadow-sm">
                    <ListingForm />
                </div>
            </main>
        </MarketplaceGate>
    );
}
