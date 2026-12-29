import { describe, expect, it } from "vitest";
import { passwordScore } from "@/components/AuraMaxWelcome";

describe("MAX sign-up password meter", () => {
  it("rates nothing as 0 and anything under 6 characters as too short", () => {
    expect(passwordScore("")).toBe(0);
    expect(passwordScore("Ab1!")).toBe(1);
  });
  it("rates longer and more varied passwords higher, up to 4", () => {
    expect(passwordScore("abcdef")).toBe(1);
    expect(passwordScore("abcdef12")).toBe(2);
    expect(passwordScore("Abcdef12")).toBe(3);
    expect(passwordScore("Blue-sky-2026")).toBe(4);
  });
});
