import type { DateScope } from "@/domain/types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type WallParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

export function wallParts(date: Date, timeZone: string): WallParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const bag = Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, part.value]));
  const hour = Number(bag.hour);
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: hour === 24 ? 0 : hour,
    minute: Number(bag.minute),
    weekday: WEEKDAYS.indexOf(bag.weekday ?? ""),
  };
}

export function businessDate(date: Date, timeZone: string): string {
  const parts = wallParts(date, timeZone);
  return isoDate(parts.year, parts.month, parts.day);
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatWhen(iso: string, timeZone: string): string {
  const parts = wallParts(new Date(iso), timeZone);
  const month = new Intl.DateTimeFormat("en-US", { timeZone, month: "short" }).format(new Date(iso));
  const hour12 = parts.hour % 12 || 12;
  const suffix = parts.hour < 12 ? "AM" : "PM";
  return `${month} ${parts.day} · ${hour12}:${String(parts.minute).padStart(2, "0")} ${suffix}`;
}

export function formatClock(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function toDateTimeLocalValue(iso: string, timeZone: string): string {
  const parts = wallParts(new Date(iso), timeZone);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function zonedWallTimeToUtc(
  value: string,
  timeZone: string,
): { ok: true; iso: string } | { ok: false; message: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return { ok: false, message: "Enter a valid date and time." };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return { ok: false, message: "Enter a valid date and time." };
  }

  let instant = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const shown = wallParts(new Date(instant), timeZone);
    const shownUtc = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute, 0);
    const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
    const delta = desired - shownUtc;
    if (delta === 0) break;
    instant += delta;
  }

  const check = wallParts(new Date(instant), timeZone);
  const matches =
    check.year === year && check.month === month && check.day === day && check.hour === hour && check.minute === minute;
  if (!matches) {
    return {
      ok: false,
      message: "That time does not exist when Orlando changes clocks. Choose a different time.",
    };
  }

  const sameWall = (offsetMs: number) => {
    const other = wallParts(new Date(instant + offsetMs), timeZone);
    return other.year === year && other.month === month && other.day === day && other.hour === hour && other.minute === minute;
  };
  if (sameWall(-60 * 60 * 1000) || sameWall(60 * 60 * 1000)) {
    return {
      ok: false,
      message: "That time happens twice when Orlando changes clocks. Choose a different time.",
    };
  }

  return { ok: true, iso: new Date(instant).toISOString() };
}

export type Period = { label: string; from: number; to: number };

export function periodFor(scope: DateScope, now: Date, timeZone: string): Period {
  const day = 24 * 60 * 60 * 1000;
  const end = now.getTime();
  if (scope === "today") {
    const parts = wallParts(now, timeZone);
    const start = zonedWallTimeToUtc(
      `${isoDate(parts.year, parts.month, parts.day)}T00:00`,
      timeZone,
    );
    return {
      label: "Today",
      from: start.ok ? new Date(start.iso).getTime() : end,
      to: end,
    };
  }
  if (scope === "last-30-days") {
    return { label: "Last 30 days", from: end - 30 * day, to: end };
  }
  if (scope === "previous-7-days") {
    return { label: "Previous 7 days", from: end - 14 * day, to: end - 7 * day };
  }
  return { label: "Last 7 days", from: end - 7 * day, to: end };
}

export function scopeLabel(scope: DateScope): string {
  switch (scope) {
    case "today":
      return "Today";
    case "last-30-days":
      return "Last 30 days";
    case "previous-7-days":
      return "Previous 7 days";
    case "last-7-days":
      return "Last 7 days";
  }
}

export function businessMinutes(startIso: string, endIso: string, timeZone: string, open: string, close: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  const openMin = parseHourMinute(open);
  const closeMin = parseHourMinute(close);
  if (openMin === null || closeMin === null || closeMin <= openMin) return 0;
  let total = 0;
  let cursor = start;
  for (let guard = 0; guard < 400 && cursor < end; guard += 1) {
    const parts = wallParts(new Date(cursor), timeZone);
    if (parts.weekday >= 1 && parts.weekday <= 5) {
      const openIso = atWall(parts, Math.floor(openMin / 60), openMin % 60, timeZone);
      const closeIso = atWall(parts, Math.floor(closeMin / 60), closeMin % 60, timeZone);
      if (openIso && closeIso) {
        const from = Math.max(cursor, new Date(openIso).getTime());
        const to = Math.min(end, new Date(closeIso).getTime());
        if (to > from) total += (to - from) / 60000;
      }
    }
    const next = nextLocalMidnight(parts, timeZone);
    if (next <= cursor) break;
    cursor = next;
  }
  return Math.round(total);
}

function nextLocalMidnight(parts: WallParts, timeZone: string): number {
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  const iso = atWall(
    {
      year: utc.getUTCFullYear(),
      month: utc.getUTCMonth() + 1,
      day: utc.getUTCDate(),
      hour: 0,
      minute: 0,
      weekday: 0,
    },
    0,
    0,
    timeZone,
  );
  return iso ? new Date(iso).getTime() : cursorFallback(parts);
}

function cursorFallback(parts: WallParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day + 1);
}

function atWall(parts: WallParts, hour: number, minute: number, timeZone: string): string | null {
  const parsed = zonedWallTimeToUtc(
    `${isoDate(parts.year, parts.month, parts.day)}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    timeZone,
  );
  return parsed.ok ? parsed.iso : null;
}

export function nextWorkingSlot(now: Date, timeZone: string, startHour = 9, endHour = 17): string {
  const parts = wallParts(now, timeZone);
  const weekday = parts.weekday;
  const workday = weekday >= 1 && weekday <= 5;
  if (workday && parts.hour < startHour) {
    const slot = atWall(parts, startHour, 0, timeZone);
    if (slot) return slot;
  }
  if (workday && parts.hour < endHour) {
    const plusHour = new Date(now.getTime() + 60 * 60 * 1000);
    const plusParts = wallParts(plusHour, timeZone);
    const inside =
      plusParts.weekday >= 1 &&
      plusParts.weekday <= 5 &&
      (plusParts.hour > startHour || (plusParts.hour === startHour && plusParts.minute === 0)) &&
      plusParts.hour < endHour;
    if (inside) return plusHour.toISOString();
  }

  const cursor = new Date(now.getTime());
  for (let step = 1; step <= 8; step += 1) {
    cursor.setTime(now.getTime() + step * 24 * 60 * 60 * 1000);
    const next = wallParts(cursor, timeZone);
    if (next.weekday >= 1 && next.weekday <= 5) {
      const slot = atWall(next, startHour, 0, timeZone);
      if (slot) return slot;
    }
  }
  return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
}

export function isOutsideBusinessHours(
  iso: string,
  timeZone: string,
  startHour: number,
  endHour: number,
): boolean {
  const parts = wallParts(new Date(iso), timeZone);
  if (parts.weekday === 0 || parts.weekday === 6) return true;
  const minutes = parts.hour * 60 + parts.minute;
  return minutes < startHour * 60 || minutes >= endHour * 60;
}

export function parseHourMinute(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function dueText(dueAt: string | null, now: Date): string {
  if (!dueAt) return "No follow-up";
  const minutes = Math.round((new Date(dueAt).getTime() - now.getTime()) / 60000);
  if (minutes < 0) return `${Math.abs(minutes)} min overdue`;
  if (minutes < 120) return `Due in ${minutes} min`;
  return formatWhen(dueAt, "America/New_York");
}
