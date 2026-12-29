import { auth, type Session } from "@/lib/auth";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
    ClipboardCheck,
    Gift,
    LayoutDashboard,
    LogOut,
    Menu,
    Package,
    PartyPopper,
    Receipt,
    Repeat,
    Search,
    Settings,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Star,
    Store,
    Tag,
    Undo2,
    Users,
    Wallet,
    X,
} from "lucide-react";
import { createElement, useEffect, useMemo, useRef, useState, type ComponentType } from "react";

type NavItem = {
    label: string;
    link: string;
    icon: ComponentType<{ className?: string }>;
    badgeKey?: "inventory" | "orders" | "returns";
};

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
    {
        group: "Overview",
        items: [{ label: "Dashboard", link: "/", icon: LayoutDashboard }],
    },
    {
        group: "Catalog",
        items: [
            { label: "Holidays", link: "/holidays", icon: PartyPopper },
            { label: "Kits", link: "/kits", icon: Gift },
            { label: "Inventory", link: "/inventory", icon: Package, badgeKey: "inventory" },
            { label: "Add-ons", link: "/addons", icon: Sparkles },
        ],
    },
    {
        group: "Revenue",
        items: [
            { label: "Plans", link: "/plans", icon: Tag },
            { label: "Subscriptions", link: "/subscriptions", icon: Repeat },
            { label: "Orders", link: "/orders", icon: Receipt, badgeKey: "orders" },
            { label: "Returns", link: "/returns", icon: Undo2, badgeKey: "returns" },
        ],
    },
    {
        group: "Marketplace",
        items: [
            { label: "Sellers", link: "/marketplace/sellers", icon: Store },
            { label: "Listing Review", link: "/marketplace/listings", icon: ClipboardCheck },
            { label: "Payouts", link: "/marketplace/payouts", icon: Wallet },
            { label: "Marketplace Settings", link: "/marketplace/settings", icon: SlidersHorizontal },
        ],
    },
    {
        group: "People",
        items: [
            { label: "Reviews", link: "/reviews", icon: Star },
            { label: "Customers", link: "/customers", icon: Users },
            { label: "Users", link: "/users", icon: ShieldCheck },
            { label: "Settings", link: "/settings", icon: Settings },
        ],
    },
];

const CRUMB: Record<string, string> = {
    "/": "Dashboard",
    "/holidays": "Holidays",
    "/kits": "Kits",
    "/inventory": "Inventory",
    "/addons": "Add-ons",
    "/plans": "Plans",
    "/subscriptions": "Subscriptions",
    "/orders": "Orders",
    "/returns": "Returns",
    "/reviews": "Reviews",
    "/customers": "Customers",
    "/users": "Users",
    "/settings": "Settings",
    "/marketplace/sellers": "Sellers",
    "/marketplace/listings": "Listing Review",
    "/marketplace/payouts": "Payouts",
    "/marketplace/settings": "Marketplace Settings",
};

const DEVELOPER_ALLOWED_LINKS = new Set([
    "/",
    "/holidays",
    "/kits",
    "/inventory",
    "/addons",
    "/plans",
    "/marketplace/listings",
    "/marketplace/settings",
    "/settings",
]);

function roleLabel(role?: string | null) {
    switch (role) {
        case "superadmin":
            return "Super User";
        case "developer":
            return "Developer";
        default:
            return "Admin";
    }
}

function getInitials(str?: string | null) {
    return (str?.match(/\b(\w)/g) ?? []).slice(0, 2).join("").toUpperCase() || "CB";
}

export type SidebarBadges = Partial<Record<"inventory" | "orders" | "returns", number>>;

export function Sidebar({
    user,
    badges,
    mobileOpen = false,
    onMobileClose,
}: {
    user: Session["user"];
    badges?: SidebarBadges;
    mobileOpen?: boolean;
    onMobileClose?: () => void;
}) {
    const navigate = useNavigate();
    const [signingOut, setSigningOut] = useState(false);

    useEffect(() => {
        if (!mobileOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onMobileClose?.();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [mobileOpen, onMobileClose]);

    const handleSignOut = () => {
        if (signingOut) return;
        setSigningOut(true);
        void auth.signOut({
            fetchOptions: {
                onSuccess: () => navigate({ to: "/signin" }),
                onError: () => setSigningOut(false),
            },
        });
    };

    const navBody = (onNavigate?: () => void) => (
        <>
            <div className="sb-logo">
                <span className="mark">CeleBrease</span>
                <span className="tag">Admin</span>
                {onNavigate && (
                    <button
                        type="button"
                        className="icon-btn"
                        aria-label="Close navigation"
                        onClick={onNavigate}
                        style={{ marginLeft: "auto", width: 32, height: 32 }}
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                )}
            </div>
            <nav className="sb-nav" aria-label="Admin navigation">
                {NAV_GROUPS.map((g) => {
                    const visibleItems =
                        user?.role === "developer"
                            ? g.items.filter((item) => DEVELOPER_ALLOWED_LINKS.has(item.link))
                            : g.items;
                    if (visibleItems.length === 0) return null;
                    return (
                        <div key={g.group}>
                            <div className="sb-group">{g.group}</div>
                            {visibleItems.map((item) => {
                                const count = item.badgeKey ? badges?.[item.badgeKey] ?? 0 : 0;
                                return (
                                    <Link
                                        key={item.link}
                                        to={item.link}
                                        className="sb-item"
                                        activeOptions={{ exact: item.link === "/" }}
                                        activeProps={{ className: "sb-item active" }}
                                        onClick={onNavigate}
                                    >
                                        <span className="ic">{createElement(item.icon, { className: "size-[17px]" })}</span>
                                        <span>{item.label}</span>
                                        {count > 0 && <span className="sb-badge">{count}</span>}
                                    </Link>
                                );
                            })}
                        </div>
                    );
                })}
            </nav>
            <div className="sb-foot">
                <div className="sb-user">
                    <div className="av">{getInitials(user?.name)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="nm">{user?.name ?? "Admin"}</div>
                        <div className="rl">{roleLabel(user?.role)}</div>
                    </div>
                    <button
                        type="button"
                        className="sb-signout-btn"
                        aria-label="Sign out"
                        title="Sign out"
                        disabled={signingOut}
                        onClick={handleSignOut}
                    >
                        <LogOut className="size-4" aria-hidden="true" />
                    </button>
                </div>
            </div>
        </>
    );

    return (
        <>
            <aside className="sidebar">{navBody()}</aside>
            {mobileOpen && (
                <div
                    className="sb-mobile-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Admin navigation"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) onMobileClose?.();
                    }}
                >
                    <aside className="sb-mobile-drawer">{navBody(onMobileClose)}</aside>
                </div>
            )}
        </>
    );
}

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav?: () => void }) {
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const navigate = useNavigate();
    const current = CRUMB[pathname] ?? "Dashboard";

    const [query, setQuery] = useState("");
    const [openResults, setOpenResults] = useState(false);
    const searchRef = useRef<HTMLInputElement>(null);

    const allNavItems = useMemo(
        () => NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group }))),
        [],
    );

    const matches = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return allNavItems.filter(
            (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
        );
    }, [query, allNavItems]);

    return (
        <div className="topbar">
            <button
                type="button"
                className="icon-btn mob-menu-btn"
                aria-label="Open navigation"
                onClick={onOpenMobileNav}
            >
                <Menu className="size-[18px]" aria-hidden="true" />
            </button>
            <div className="crumb">
                <b>{current}</b>
                {current !== "Dashboard" && " · CeleBrease"}
            </div>
            <div className="search" style={{ position: "relative" }}>
                <Search className="size-[15px]" aria-hidden="true" />
                <input
                    ref={searchRef}
                    value={query}
                    placeholder="Jump to admin section…"
                    aria-label="Jump to admin section"
                    onFocus={() => setOpenResults(true)}
                    onBlur={() => setTimeout(() => setOpenResults(false), 150)}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") {
                            setQuery("");
                            setOpenResults(false);
                            searchRef.current?.blur();
                        } else if (e.key === "Enter" && matches.length > 0) {
                            e.preventDefault();
                            void navigate({ to: matches[0].link });
                            setQuery("");
                            setOpenResults(false);
                        }
                    }}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setOpenResults(true);
                    }}
                />
                {openResults && matches.length > 0 && (
                    <div
                        role="listbox"
                        aria-label="Admin sections"
                        style={{
                            position: "absolute",
                            top: "calc(100% + 6px)",
                            left: 0,
                            right: 0,
                            background: "#fff",
                            border: "1px solid var(--line)",
                            borderRadius: "var(--radius-sm)",
                            boxShadow: "var(--shadow-md)",
                            zIndex: 40,
                            overflow: "hidden",
                        }}
                    >
                        {matches.slice(0, 6).map((item) => (
                            <button
                                key={item.link}
                                type="button"
                                role="option"
                                aria-selected={false}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    void navigate({ to: item.link });
                                    setQuery("");
                                    setOpenResults(false);
                                }}
                                style={{
                                    width: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: "9px 12px",
                                    fontSize: 13,
                                    background: "transparent",
                                    border: "none",
                                    borderBottom: "1px solid var(--line)",
                                    cursor: "pointer",
                                    textAlign: "left",
                                    color: "var(--ink)",
                                }}
                            >
                                <span style={{ fontWeight: 600 }}>{item.label}</span>
                                <span style={{ fontSize: 11, color: "var(--ink-soft)" }}>{item.group}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
