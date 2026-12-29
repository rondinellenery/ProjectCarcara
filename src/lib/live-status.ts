/** Only fresh, valid readings from the existing local endpoint may be shown. */
export type LiveReading = {
  players: number;
  max: number;
  at: number;
  names?: string[] | undefined;
  mods?: string[] | undefined;
};

const stringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);

export function freshReading(value: unknown, now: number | null): LiveReading | null {
  if (now === null || !value || typeof value !== "object") return null;
  const data = value as Partial<LiveReading>;
  if (
    !Number.isSafeInteger(data.players) ||
    data.players! < 0 ||
    !Number.isSafeInteger(data.max) ||
    data.max! <= 0 ||
    typeof data.at !== "number" ||
    !Number.isFinite(data.at) ||
    data.at > now + 5000 ||
    now - data.at >= 50000
  )
    return null;
  // Names belong to the console's reading, not an inferred account association.
  return {
    players: data.players!,
    max: data.max!,
    at: data.at,
    names: stringList(data.names) && data.names.length === data.players ? data.names : undefined,
    mods: stringList(data.mods) ? [...new Set(data.mods)] : undefined,
  };
}
