import { describe, expect, it } from "vitest";
import { resolveImageUrl, toQuery } from "./base";

describe("admin api base helpers", () => {
    it("resolves absolute and relative image URLs", () => {
        expect(resolveImageUrl("")).toBe("");
        expect(resolveImageUrl(null)).toBe("");
        expect(resolveImageUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
        expect(resolveImageUrl("/uploads/kit.jpg")).toBe("https://celebrease.com/uploads/kit.jpg");
        expect(resolveImageUrl("uploads/kit.jpg")).toBe("https://celebrease.com/uploads/kit.jpg");
    });

    it("builds query strings skipping empty and undefined values", () => {
        expect(toQuery({ a: "1", b: undefined, c: "", d: 2, e: false })).toBe("?a=1&d=2&e=false");
        expect(toQuery({ a: undefined, b: "" })).toBe("");
    });
});
