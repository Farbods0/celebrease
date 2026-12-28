import { MarketplaceConfig, MarketplaceKit, MarketplaceSellerSummary } from "@/lib/api";
import { apiPrefix, apiURL } from "@/lib/api/base";
import { SellerStorefrontData, ShopClient } from "./shop-client";

export const revalidate = 30;

async function fetchJson<T>(path: string): Promise<T | null> {
    try {
        const res = await fetch(apiURL(`${apiPrefix}${path}`), {
            next: { revalidate: 30 },
            signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) return null;
        return (await res.json()) as T;
    } catch {
        return null;
    }
}

export default async function SellerStorefrontPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    const [config, rawSeller] = await Promise.all([
        fetchJson<MarketplaceConfig>("/marketplace/config"),
        fetchJson<{
            seller?: MarketplaceSellerSummary & { createdAt?: string };
            kits?: MarketplaceKit[];
            items?: MarketplaceKit[];
        }>(`/marketplace/sellers/${slug}`),
    ]);

    const initialData: SellerStorefrontData | null =
        rawSeller?.seller
            ? {
                  seller: rawSeller.seller,
                  kits: rawSeller.kits ?? rawSeller.items ?? [],
              }
            : null;

    return (
        <ShopClient
            slug={slug}
            initialConfig={config}
            initialData={initialData}
        />
    );
}
