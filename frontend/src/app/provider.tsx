"use client";

import { setAnalyticsUser } from "@/lib/analytics";
import { auth } from "@/lib/auth";
import type { MarketplaceConfig } from "@/lib/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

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

    const { data: session } = auth.useSession();
    useEffect(() => {
        setAnalyticsUser(session?.user?.id ?? null);
    }, [session?.user?.id]);

    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
