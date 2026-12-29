import { Toaster } from "@/components/ui/sonner";
import { TanStackDevtools } from "@tanstack/react-devtools";
import { Outlet, createRootRoute } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

import "../styles.css";
import "../celebrease-admin.css";

export const Route = createRootRoute({
    component: RootComponent,
});

function RootComponent() {
    const isStaging = import.meta.env.VITE_ENV === "staging";

    return (
        <>
            {isStaging && (
                <div
                    role="status"
                    aria-label="Staging environment"
                    className="sticky top-0 z-50 w-full bg-amber-400 text-amber-950 text-center text-xs font-bold tracking-wider uppercase py-1.5 px-3 border-b border-amber-500/40 shadow-xs"
                >
                    STAGING – not live
                </div>
            )}
            <div className="min-h-screen flex flex-col">
                <Outlet />
            </div>
            <Toaster />
            {import.meta.env.DEV && (
                <TanStackDevtools
                    config={{ position: "bottom-right" }}
                    plugins={[{ name: "TanStack Router", render: <TanStackRouterDevtoolsPanel /> }]}
                />
            )}
        </>
    );
}
