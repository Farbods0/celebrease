"use client";

import type { MarketplaceConfig } from "@/lib/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

export default function Provider({
    children,
    initialMarketplaceConfig,
}: {
    children: React.ReactNode;
    initialMarketplaceConfig?: MarketplaceConfig | null;
}) {
    const [queryClient] = useState(() => {
        const client = new QueryClient({
            defaultOptions: {
                queries: {
                    refetchOnWindowFocus: false,
                },
            },
        });
        if (initialMarketplaceConfig) {
            client.setQueryData(["marketplace", "config"], initialMarketplaceConfig);
        }
        return client;
    });

    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
