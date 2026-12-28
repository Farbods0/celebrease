import { ApiHoliday, MarketplaceConfig, MarketplaceKit } from "@/lib/api";
import { apiPrefix, apiURL } from "@/lib/api/base";
import { MarketplaceBrowseClient } from "./marketplace-browse-client";

export const revalidate = 30;

async function fetchJson<T>(path: string): Promise<T | null> {
    try {
        const res = await fetch(`${apiURL}${apiPrefix}${path}`, {
            next: { revalidate: 30 },
            signal: AbortSignal.timeout(2500),
        });
        if (!res.ok) return null;
        return (await res.json()) as T;
    } catch {
        return null;
    }
}

export default async function MarketplaceBrowsePage() {
    const [config, kitsData, holidaysData] = await Promise.all([
        fetchJson<MarketplaceConfig>("/marketplace/config"),
        fetchJson<{ items: MarketplaceKit[] }>("/marketplace/kits"),
        fetchJson<{ items: ApiHoliday[] }>("/holidays"),
    ]);

    return (
        <MarketplaceBrowseClient
            initialConfig={config}
            initialKits={kitsData?.items ?? []}
            initialHolidays={holidaysData?.items ?? []}
        />
    );
}
