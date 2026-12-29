"use client";

import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import Link from "next/link";

export function FooterSellerLink() {
    const { enabled } = useMarketplaceConfig();
    if (!enabled) return null;

    return <Link href="/sell">Become a Seller</Link>;
}
