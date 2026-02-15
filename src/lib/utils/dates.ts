import {
  format,
  formatDistanceToNow,
  isToday,
  isYesterday,
  isThisWeek,
  isThisYear,
} from "date-fns";

export function formatMessageTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) return format(date, "HH:mm");
  if (isYesterday(date)) return "Yesterday";
  if (isThisWeek(date)) return format(date, "EEE");
  if (isThisYear(date)) return format(date, "d MMM");
  return format(date, "d MMM yyyy");
}

export function formatRelativeTime(dateStr: string): string {
  return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
}

export function formatEventTime(startStr: string, endStr: string, allDay: boolean): string {
  if (allDay) {
    const start = parseEventLocalDate(startStr, true);
    const end = parseEventLocalDate(endStr, true);
    if (
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate()
    ) {
      return "All day";
    }
    return `${format(start, "d MMM")} – ${format(end, "d MMM")}`;
  }
  const start = new Date(startStr);
  const end = new Date(endStr);
  return `${format(start, "HH:mm")} – ${format(end, "HH:mm")}`;
}

export function formatEventDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEE, d MMM yyyy");
}

/**
 * Parse an event date, treating all-day events as local dates.
 * All-day events are stored as midnight UTC which shifts to the previous day
 * in timezones behind UTC. This extracts the YYYY-MM-DD and creates a local date.
 */
export function parseEventLocalDate(dateStr: string, allDay: boolean): Date {
  if (allDay) {
    const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(dateStr);
}

/**
 * Check whether an event spans a given calendar day.
 * Handles multi-day events and all-day UTC correction.
 */
export function eventSpansDay(
  event: { start_time: string; end_time: string; all_day: boolean },
  day: Date,
): boolean {
  const start = parseEventLocalDate(event.start_time, event.all_day);
  const end = parseEventLocalDate(event.end_time, event.all_day);
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
  return start <= dayEnd && end >= dayStart;
}
