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
  if (allDay) return "All day";
  const start = new Date(startStr);
  const end = new Date(endStr);
  return `${format(start, "HH:mm")} - ${format(end, "HH:mm")}`;
}

export function formatEventDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEE, d MMM yyyy");
}
