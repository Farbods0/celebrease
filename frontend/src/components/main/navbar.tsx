"use client";

import { useMarketplaceConfig } from "@/hooks/use-marketplace-config";
import { auth } from "@/lib/auth";
import { useHydrateLoves } from "@/lib/loves-store";
import { Heart, LogOut, Menu, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const navLinks = [
    { label: "Home", href: "/" },
    { label: "Shop Kits", href: "/shop-kits" },
    { label: "Subscription", href: "/subscription" },
    { label: "How It Works", href: "/how-it-works" },
    { label: "About Us", href: "/about" },
];

export default function Navbar() {
    const { data } = auth.useSession();
    const { enabled: marketplaceEnabled } = useMarketplaceConfig();
    const router = useRouter();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);

    const hamburgerRef = useRef<HTMLButtonElement>(null);
    const drawerRef = useRef<HTMLDivElement>(null);
    const wasOpenRef = useRef(false);

    useHydrateLoves(!!data?.user);

    const visibleLinks = marketplaceEnabled
        ? [...navLinks, { label: "Become a Seller", href: "/sell" }]
        : navLinks;

    const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

    const closeDrawer = useCallback(() => {
        setOpen(false);
    }, []);

    // Focus trap, Escape close, and focus restoration for the mobile drawer
    useEffect(() => {
        if (!open) {
            if (wasOpenRef.current) {
                wasOpenRef.current = false;
                hamburgerRef.current?.focus();
            }
            return;
        }
        wasOpenRef.current = true;

        const drawer = drawerRef.current;
        if (!drawer) return;

        const focusables = Array.from(
            drawer.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
        );
        focusables[0]?.focus();

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                closeDrawer();
                return;
            }
            if (e.key === "Tab" && focusables.length > 0) {
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [open, closeDrawer]);

    const handleSkipToMain = (e: React.MouseEvent<HTMLAnchorElement>) => {
        const mainEl = document.querySelector<HTMLElement>("main, #cb-page-content");
        if (mainEl) {
            e.preventDefault();
            if (!mainEl.hasAttribute("tabindex")) {
                mainEl.setAttribute("tabindex", "-1");
            }
            mainEl.focus();
            mainEl.scrollIntoView({ block: "start" });
        }
    };

    return (
        <>
            <a href="#cb-page-content" className="cb-skip-link" onClick={handleSkipToMain}>
                Skip to main content
            </a>
            <div className="cb-announce">🎁 <strong>Winter 2026 holidays are now booking</strong> — reserve your kit before slots fill</div>
            <nav className="cb-nav" aria-label="Primary">
                <div className="cb-nav-inner">
                    <Link href="/" className="cb-logo">
                        <img src="/celebrease-logo.svg" alt="" aria-hidden="true" height={34} style={{ height: 34, width: "auto" }} />
                        CeleBrease
                    </Link>

                    <div className="cb-nav-links">
                        {visibleLinks.map((item) => (
                            <Link key={item.href} href={item.href} className={isActive(item.href) ? "active" : ""}>
                                {item.label}
                            </Link>
                        ))}
                    </div>

                    <div className="cb-nav-actions">
                        <Link href="/wishlist" className="cb-nav-icon" aria-label="Wishlist" title="Wishlist">
                            <Heart size={18} strokeWidth={1.8} aria-hidden="true" />
                        </Link>
                        <Link href="/cart" className="cb-nav-icon" aria-label="Cart" title="Cart">
                            <ShoppingBag size={18} strokeWidth={1.8} aria-hidden="true" />
                        </Link>
                        {data?.user ? (
                            <>
                                <Link href="/account" className="cb-pill-grad signin">Account</Link>
                                <button
                                    type="button"
                                    className="cb-nav-icon"
                                    aria-label="Sign out"
                                    title="Sign out"
                                    onClick={async () =>
                                        await auth.signOut({ fetchOptions: { onSuccess: () => router.push("/") } })
                                    }
                                >
                                    <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
                                </button>
                            </>
                        ) : (
                            <Link href="/signin" className="cb-pill-grad signin">Sign In</Link>
                        )}
                        <button
                            ref={hamburgerRef}
                            type="button"
                            className="cb-hamburger"
                            aria-label={open ? "Close menu" : "Open menu"}
                            aria-expanded={open}
                            aria-controls="cb-mobile-drawer"
                            onClick={() => setOpen((v) => !v)}
                        >
                            {open ? <X size={20} strokeWidth={1.8} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.8} aria-hidden="true" />}
                        </button>
                    </div>
                </div>
            </nav>

            {open && (
                <div
                    ref={drawerRef}
                    id="cb-mobile-drawer"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Mobile navigation"
                    className="cb-mobile-drawer"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeDrawer();
                    }}
                >
                    <div className="cb-mobile-drawer-panel">
                        {visibleLinks.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={closeDrawer}
                                style={{ display: "block", padding: "12px 0", fontWeight: isActive(item.href) ? 700 : 500, borderBottom: "1px solid var(--cb-line)" }}
                            >
                                {item.label}
                            </Link>
                        ))}
                        <Link
                            href={data?.user ? "/account" : "/signin"}
                            onClick={closeDrawer}
                            className="cb-pill-grad"
                            style={{ marginTop: 14, justifyContent: "center", width: "100%" }}
                        >
                            {data?.user ? "Account" : "Sign In"}
                        </Link>
                    </div>
                </div>
            )}
        </>
    );
}
