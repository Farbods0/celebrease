import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
    if (process.env.NEXT_PUBLIC_ENV === "staging") {
        return {
            rules: {
                userAgent: "*",
                disallow: "/",
            },
        };
    }

    return {
        rules: {
            userAgent: "*",
            allow: "/",
            disallow: ["/api/", "/admin/"],
        },
        sitemap: "https://celebrease.com/sitemap.xml",
    };
}
