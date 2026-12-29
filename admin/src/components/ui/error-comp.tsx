import { Button } from "@/components/ui/button";
import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { AlertCircle, Check, Copy, RotateCw } from "lucide-react";
import { useState } from "react";

export function ErrorComp(props: ErrorComponentProps) {
    const [copied, setCopied] = useState(false);

    const errorMessage =
        props.error instanceof Error
            ? props.error.message
            : typeof props.error === "object" && props.error !== null && "message" in props.error
              ? String((props.error as { message?: unknown }).message ?? "")
              : "";

    const handleCopy = async () => {
        if (!errorMessage) return;
        try {
            await navigator.clipboard?.writeText(errorMessage);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard unavailable in restricted/non-HTTPS contexts
        }
    };

    return (
        <div className="flex-1 flex items-center justify-center p-8" role="alert">
            <div className="flex flex-col items-center gap-5 max-w-sm text-center">
                <div className="flex items-center justify-center size-16 rounded-2xl bg-destructive/8 border border-destructive/15">
                    <AlertCircle className="size-8 text-destructive" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="grid gap-1.5">
                    <h2 className="text-lg font-semibold text-foreground">Something went wrong</h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        An unexpected error occurred while loading this page. This is usually temporary, please try again.
                    </p>
                </div>
                {errorMessage && (
                    <details className="w-full rounded-lg bg-muted px-4 py-3 text-left">
                        <summary className="text-xs font-medium text-muted-foreground cursor-pointer select-none">
                            Technical details
                        </summary>
                        <div className="mt-2 flex items-start justify-between gap-2">
                            <p className="text-xs font-mono text-muted-foreground break-all">{errorMessage}</p>
                            <button
                                type="button"
                                onClick={handleCopy}
                                aria-label="Copy error details"
                                className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"
                            >
                                {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                            </button>
                        </div>
                    </details>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button variant="outline" onClick={props.reset} className="gap-2">
                        <RotateCw className="size-4" aria-hidden="true" />
                        Try Again
                    </Button>
                    <Button variant="ghost" asChild>
                        <Link to="/">Back to Dashboard</Link>
                    </Button>
                </div>
            </div>
        </div>
    );
}
