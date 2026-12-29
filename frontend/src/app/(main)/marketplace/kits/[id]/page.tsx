import { MarketplaceConfig, MarketplaceKit } from "@/lib/api";
import { apiPrefix, apiURL } from "@/lib/api/base";
import { MarketplaceKitDetailClient } from "./kit-detail-client";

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

export default async function MarketplaceKitDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const [config, kitData] = await Promise.all([
        fetchJson<MarketplaceConfig>("/marketplace/config"),
        fetchJson<MarketplaceKit | { kit: MarketplaceKit }>(`/marketplace/kits/${id}`),
    ]);

    const initialKit =
        kitData && "kit" in kitData ? kitData.kit : (kitData as MarketplaceKit | null);

    return (
        <MarketplaceKitDetailClient
            kitId={id}
            initialConfig={config}
            initialKit={initialKit}
        />
    );
}
