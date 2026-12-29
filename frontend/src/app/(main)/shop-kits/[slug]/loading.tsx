import { Skeleton } from "@/components/ui/skeleton";

export default function HolidayLoading() {
    return (
        <div className="cb">
            <div style={{ maxWidth: "var(--cb-max)", margin: "0 auto", padding: "22px 24px 0" }}>
                <Skeleton className="h-4 w-48" />
            </div>
            <div className="cb-kit-page">
                <div className="cb-kit-left">
                    <div className="cb-gallery">
                        <Skeleton className="w-full rounded-[22px]" style={{ aspectRatio: "4/3" }} />
                        <div className="cb-gallery-thumbs">
                            {[0, 1, 2].map((i) => (
                                <Skeleton key={i} className="w-full rounded-[14px]" style={{ aspectRatio: "4/3" }} />
                            ))}
                        </div>
                    </div>
                </div>
                <div className="cb-kit-right space-y-5">
                    <Skeleton className="h-6 w-28 rounded-full" />
                    <Skeleton className="h-10 w-3/4" />
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-5 w-5/6" />
                    <div className="grid grid-cols-3 gap-3 pt-2">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-24 rounded-2xl" />
                        ))}
                    </div>
                    <Skeleton className="h-14 w-full rounded-full mt-4" />
                </div>
            </div>
        </div>
    );
}
