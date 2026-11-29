import type React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import dayjs from "dayjs";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Helper to ensure we have a proper error object
export function ensureError(err: unknown): Error {
  if (err instanceof Error) {
    return err;
  }
  return new Error(err instanceof Object ? JSON.stringify(err) : String(err));
}

export const DISPLAY_DATETIME_FORMAT = "DD-MM-YYYY hh:mm A";
export const DISPLAY_DATE_FORMAT = "DD-MM-YYYY";
export const STORAGE_DATE_FORMAT = "YYYY-MM-DD";

/** Parse draw times stored as "HH:mm", "HH:mm:ss", "h:mm A", or "h:mm:ss A". */
export function parseDrawTime(time: string): { hour: number; minute: number; second: number } | null {
  const hhmmss = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hhmmss) {
    return {
      hour: Number(hhmmss[1]),
      minute: Number(hhmmss[2]),
      second: Number(hhmmss[3] ?? 0),
    };
  }

  const ampm = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = Number(ampm[2]);
    const second = Number(ampm[3] ?? 0);
    const meridiem = ampm[4].toUpperCase();

    if (meridiem === "PM" && hour !== 12) hour += 12;
    if (meridiem === "AM" && hour === 12) hour = 0;

    return { hour, minute, second };
  }

  return null;
}

/**
 * Format user-facing dates/times as `DD-MM-YYYY hh:mm A`.
 * Pass `time` (e.g. "17:15") to combine a calendar date with a draw time.
 * Date-only inputs (`YYYY-MM-DD`) render as `DD-MM-YYYY`.
 * Timestamp inputs render with both date and time.
 */
export function formatDisplayDateTime(
  date: string | Date | dayjs.Dayjs,
  time?: string,
  format: string = DISPLAY_DATETIME_FORMAT,
): string {
  const base = dayjs(date);
  if (!base.isValid()) return "";

  let effective = base;

  if (time) {
    const parsed = parseDrawTime(time);
    if (parsed) {
      effective = base.hour(parsed.hour).minute(parsed.minute).second(0);
    } else {
      // time string couldn't be parsed — nothing to merge in, fall back to base
      return `${base.format(DISPLAY_DATE_FORMAT)} ${time}`;
    }
  }

  return effective.format(format);
}

/** Normalize copied table selections by trimming whitespace around each line and dropping blank lines. */
export function handleCleanTableCopy(e: React.ClipboardEvent) {
  const raw = window.getSelection()?.toString() ?? "";
  if (!raw) return;

  const cleaned = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");

  if (!cleaned) return;
  e.preventDefault();
  e.clipboardData.setData("text/plain", cleaned);
}
