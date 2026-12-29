// Rules the owner set for the server clock and the occupancy bar.

export type OccupancyLevel = "green" | "yellow" | "red" | "full";

/** Green up to 60%, yellow up to 90%, red above 90%, full when every slot is taken. */
export function occupancyLevel(players: number, maxPlayers: number): OccupancyLevel {
  if (maxPlayers <= 0 || players >= maxPlayers) return "full";
  const ratio = players / maxPlayers;
  if (ratio > 0.9) return "red";
  if (ratio > 0.6) return "yellow";
  return "green";
}

function toSeconds(time: string): number {
  const [h = "0", m = "0", s = "0"] = time.split(":");
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

function secondsOfDay(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 3600 + get("minute") * 60 + get("second");
}

export interface ScheduleState {
  /** True while the clock is inside the daily opening hours. */
  open: boolean;
  /** Milliseconds until the next opening (when closed) or closing (when open). */
  msUntilChange: number;
}

/** Daily window in the server's time zone; a closing time at or before the opening wraps past midnight. */
export function scheduleState(
  now: Date,
  openingTime: string,
  closingTime: string,
  timeZone: string,
): ScheduleState {
  const secs = secondsOfDay(now, timeZone);
  const o = toSeconds(openingTime);
  const c = toSeconds(closingTime);
  const open = c <= o ? secs >= o || secs < c : secs >= o && secs < c;
  const target = open ? c : o;
  let diff = (target - secs + 86400) % 86400;
  if (diff === 0) diff = 86400;
  return { open, msUntilChange: diff * 1000 - now.getMilliseconds() };
}

export const MAINTENANCE_NOTICE_MINUTES = [60, 30, 15, 5, 1] as const;

/** The notice step (60, 30, 15, 5 or 1 minute) a maintenance start falls under, or null when none applies. */
export function maintenanceNotice(now: Date, startsAt: Date): number | null {
  const minutes = (startsAt.getTime() - now.getTime()) / 60000;
  if (minutes <= 0 || minutes > 60) return null;
  let step: number | null = null;
  for (const m of MAINTENANCE_NOTICE_MINUTES) if (minutes <= m) step = m;
  return step;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** "07:00:00" -> "07h00" */
export function formatHour(time: string): string {
  const [h = "00", m = "00"] = time.split(":");
  return `${h}h${m}`;
}
