import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { toast } from "sonner";

export const auth = createAuthClient({
    fetchOptions: {
        onError(e) {
            // Ignore expected unauthenticated errors like "Failed to get session" which happen naturally for guests
            if (e.error?.status === 401 || e.error?.message === "Failed to get session") return;

            if (e.error?.status === 429) {
                toast.error("Too many requests. Please try again later.", { id: "auth-rate-limit" });
            } else if (e.error?.message) {
                toast.error(e.error.message, { id: "auth-error" });
            } else {
                toast.error("Network error: Could not reach the backend server.", { id: "auth-network-error" });
            }
        },
    },
    plugins: [
        inferAdditionalFields({
            user: {
                role: {
                    type: "string",
                },
                banned: {
                    type: "boolean",
                    defaultValue: false,
                },
                phone: {
                    type: "string",
                    required: false,
                },
                region: {
                    type: "string",
                    required: false,
                },
            },
        }),
    ],
    baseURL: typeof window !== "undefined" ? window.location.origin : (process.env.NEXT_PUBLIC_APP_CLIENT || "https://celebrease.com"),
});

export type Session = typeof auth.$Infer.Session;
