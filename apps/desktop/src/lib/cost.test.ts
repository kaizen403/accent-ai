import { describe, it, expect } from "vitest";
import { estimateCharCost, formatCharCost } from "./cost";

describe("estimateCharCost", () => {
  it("returns 0 for 0 seconds", () => {
    expect(estimateCharCost(0)).toBe(0);
  });

  it("returns 1000 for 60 seconds (1 minute)", () => {
    expect(estimateCharCost(60)).toBe(1000);
  });

  it("returns 500 for 30 seconds", () => {
    expect(estimateCharCost(30)).toBe(500);
  });

  it("returns 750 for 45 seconds", () => {
    expect(estimateCharCost(45)).toBe(750);
  });

  it("returns 5000 for 300 seconds (5 minutes)", () => {
    expect(estimateCharCost(300)).toBe(5000);
  });

  it("returns 0 for negative input", () => {
    expect(estimateCharCost(-5)).toBe(0);
  });
});

describe("formatCharCost", () => {
  it("formats 1000 as '1,000'", () => {
    expect(formatCharCost(1000)).toBe("1,000");
  });

  it("formats 5000 as '5,000'", () => {
    expect(formatCharCost(5000)).toBe("5,000");
  });
});
