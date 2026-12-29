import { Skeleton } from "@/components/ui/skeleton";

export default function CatalogLoading() {
    return (
        <div className="cb">
            <header
                style={{
                    background:
                        "radial-gradient(1100px 400px at 50% 0%, #FAEFFF 0%, var(--cb-lavender) 50%, #fff 100%)",
                    padding: "clamp(52px,6vw,76px) 24px clamp(36px,4vw,52px)",
                    textAlign: "center",
                }}
            >
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }}>
                    <Skeleton className="h-6 w-32 mx-auto mb-[14px]" />
                    <Skeleton className="h-12 w-64 mx-auto mb-[14px]" />
                    <Skeleton className="h-4 w-full max-w-[560px] mx-auto mt-4" />
                    <Skeleton className="h-4 w-3/4 max-w-[400px] mx-auto mt-2" />
                </div>
            </header>

            <div className="border-b border-[var(--cb-line)] py-4 px-6">
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }} className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-2">
                        <Skeleton className="h-9 w-24 rounded-full" />
                        <Skeleton className="h-9 w-24 rounded-full" />
                        <Skeleton className="h-9 w-24 rounded-full" />
                    </div>
                    <Skeleton className="h-9 w-48 rounded-full" />
                </div>
            </div>

            <section
                className="catalog-section"
                style={{ padding: "clamp(40px,5vw,56px) 24px clamp(72px,8vw,96px)" }}
            >
                <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto" }}>
                    <div className="catalog-skeleton-grid grid grid-cols-1 min-[376px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 lg:gap-6">
                        {[...Array(12)].map((_, i) => (
                            <Skeleton key={i} className="rounded-[22px]" style={{ aspectRatio: "4/5" }} />
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}
