export function StagingRibbon() {
    if (process.env.NEXT_PUBLIC_ENV !== "staging") {
        return null;
    }

    return (
        <div
            role="status"
            aria-label="Staging environment"
            style={{
                position: "fixed",
                bottom: 12,
                right: 12,
                zIndex: 9999,
                background: "#F59E0B",
                color: "#1A0B2E",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                padding: "6px 12px",
                borderRadius: 9999,
                boxShadow: "0 4px 14px rgba(0,0,0,0.2)",
                pointerEvents: "none",
            }}
        >
            STAGING – not live
        </div>
    );
}
