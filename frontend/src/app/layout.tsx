import Provider from "@/app/provider";
import Navbar from "@/components/main/navbar";
import { StagingRibbon } from "@/components/main/staging-ribbon";
import { Toaster } from "@/components/ui/sonner";
import type { MarketplaceConfig } from "@/lib/api";
import { apiPrefix, apiURL } from "@/lib/api/base";
import NextTopLoader from 'nextjs-toploader';
import type { Metadata } from "next";
import Script from "next/script";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-7SD5M6FJC8";
const isStaging = process.env.NEXT_PUBLIC_ENV === "staging";

// Vendored fonts (self-hosted via @fontsource), replaces next/font/google,
// which fails to build behind networks that block fonts.gstatic.com.
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/geist-sans/700.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/800.css";

import "./globals.css";
import "./celebrease.css";

export const metadata: Metadata = {
    metadataBase: new URL("https://celebrease.com"),
    title: "CeleBrease | Holiday Décor, Delivered",
    description: "Designer curated holiday decoration kits delivered to your door. Decorate beautifully. Store nothing. Get your deposit back, every time.",
    keywords: ["holiday decor", "decor subscription", "christmas decor rental", "halloween decor rental", "event decor", "diwali decor", "home styling"],
    openGraph: {
        title: "CeleBrease | Holiday Décor, Delivered",
        description: "Designer curated holiday decoration kits delivered to your door. Decorate beautifully. Store nothing.",
        url: "https://celebrease.com",
        siteName: "CeleBrease",
        images: [
            {
                url: "https://celebrease.com/uploads/og-image.png",
                width: 1200,
                height: 630,
                alt: "CeleBrease Holiday Décor",
            }
        ],
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "CeleBrease | Holiday Décor, Delivered",
        description: "Designer curated holiday decoration kits delivered to your door. Decorate beautifully. Store nothing.",
        images: ["https://celebrease.com/uploads/og-image.png"],
    },
    ...(process.env.NEXT_PUBLIC_ENV === "staging"
        ? {
              robots: {
                  index: false,
                  follow: false,
              },
          }
        : {}),
};

async function fetchInitialMarketplaceConfig(): Promise<MarketplaceConfig | null> {
    try {
        const res = await fetch(apiURL(`${apiPrefix}/marketplace/config`), {
            next: { revalidate: 30 },
            signal: AbortSignal.timeout(2500),
        });
        if (!res.ok) return null;
        return (await res.json()) as MarketplaceConfig;
    } catch {
        return null;
    }
}

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const initialMarketplaceConfig = await fetchInitialMarketplaceConfig();
    return (
        <html lang="en">
            <head>
                <link rel="preload" as="image" href="/gradient/hero.png" fetchPriority="high" />
            </head>
            <body className="min-h-screen flex flex-col">
                {!isStaging && GA_MEASUREMENT_ID ? (
                    <>
                        <Script
                            src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
                            strategy="afterInteractive"
                        />
                        <Script id="google-analytics" strategy="afterInteractive">
                            {`
                                window.dataLayer = window.dataLayer || [];
                                function gtag(){dataLayer.push(arguments);}
                                gtag('js', new Date());
                                gtag('config', '${GA_MEASUREMENT_ID}');
                            `}
                        </Script>
                    </>
                ) : null}
                <NextTopLoader color="#9B2FC9" showSpinner={false} speed={300} shadow="0 0 10px #9B2FC9,0 0 5px #9B2FC9" />
                <Provider initialMarketplaceConfig={initialMarketplaceConfig}>
                    <Navbar />
                    {children}
                    <Toaster />
                    <StagingRibbon />
                </Provider>
            </body>
        </html>
    );
}
