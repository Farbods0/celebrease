import { Sidebar, Topbar } from "@/components/main/sidebar";
import { validateSession } from "@/lib/auth";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/__main")({
    beforeLoad: async () => {
        return validateSession();
    },
    component: RouteComponent,
});

function RouteComponent() {
    const { user } = Route.useRouteContext();
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    return (
        <div className="cbadmin app">
            <Sidebar user={user} mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
            <div className="main">
                <Topbar onOpenMobileNav={() => setMobileNavOpen(true)} />
                <Outlet />
            </div>
        </div>
    );
}
