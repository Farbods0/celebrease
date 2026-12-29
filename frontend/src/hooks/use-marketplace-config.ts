"use client";

import { getMarketplaceConfig, MarketplaceConfig } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

export function useMarketplaceConfig() {
    const query = useQuery<MarketplaceConfig>({
        queryKey: ["marketplace", "config"],
        queryFn: getMarketplaceConfig,
        staleTime: 5 * 60 * 1000,
        retry: false,
    });

    return {
        ...query,
        config: query.data ?? null,
        enabled: query.isSuccess && query.data?.enabled === true,
    };
}
