import { describe, expect, it } from "vitest";
import { freshReading } from "../lib/live-status";

describe("live dashboard readings", () => {
  const now = 100000;
  const reading = { at: now - 1000, players: 1, max: 30, names: ["Rondi"], mods: [] };
  it("shows real console reading including an empty confirmed mod list", () => {
    expect(freshReading(reading, now)).toEqual(reading);
  });
  it("does not invent names or mods from a Steam count", () => {
    expect(freshReading({ at: now, players: 0, max: 30 }, now)).toEqual({
      at: now,
      players: 0,
      max: 30,
      names: undefined,
      mods: undefined,
    });
  });
  it("does not confuse missing, stale or future readings with zero players", () => {
    for (const data of [
      null,
      {},
      { ...reading, at: now - 50000 },
      { ...reading, at: now + 5001 },
      { ...reading, max: 0 },
      { ...reading, players: -1 },
    ]) {
      expect(freshReading(data, now)).toBeNull();
    }
    expect(freshReading(reading, null)).toBeNull();
  });
  it("rejects inconsistent names and malformed mods without inventing a list", () => {
    expect(freshReading({ ...reading, names: [], mods: [null] }, now)).toEqual({
      ...reading,
      names: undefined,
      mods: undefined,
    });
  });
  it("retains actual counts above capacity (admins may exceed configured limit)", () => {
    expect(freshReading({ at: now, players: 31, max: 30 }, now)?.players).toBe(31);
  });
});
