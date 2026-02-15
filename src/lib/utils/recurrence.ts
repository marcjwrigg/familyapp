import type { CalendarEvent } from "@/lib/supabase/types";

export type RecurrenceRule = {
  frequency: "daily" | "weekly" | "monthly" | "yearly";
  interval: number;
  until?: string; // ISO date string
  count?: number;
};

export function parseRecurrenceRule(json: string | null): RecurrenceRule | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as RecurrenceRule;
  } catch {
    return null;
  }
}

/**
 * Expands a recurring event into virtual instances within a given date range.
 * Returns the original event plus generated instances.
 */
export function expandRecurringEvent(
  event: CalendarEvent,
  rangeStart: Date,
  rangeEnd: Date
): CalendarEvent[] {
  const rule = parseRecurrenceRule(event.recurrence_rule);
  if (!rule) return [event];

  const results: CalendarEvent[] = [];
  const eventStart = new Date(event.start_time);
  const eventEnd = new Date(event.end_time);
  const duration = eventEnd.getTime() - eventStart.getTime();

  const until = rule.until ? new Date(rule.until) : null;
  const maxCount = rule.count ?? 365; // safety limit
  let count = 0;

  let current = new Date(eventStart);

  while (count < maxCount) {
    const instanceEnd = new Date(current.getTime() + duration);

    // Stop if past the until date
    if (until && current > until) break;

    // Stop if past the range we care about
    if (current > rangeEnd) break;

    // Include if the instance overlaps the range
    if (instanceEnd >= rangeStart && current <= rangeEnd) {
      results.push({
        ...event,
        id: count === 0 ? event.id : `${event.id}_${count}`,
        start_time: current.toISOString(),
        end_time: instanceEnd.toISOString(),
      });
    }

    count++;

    // Advance to next occurrence
    switch (rule.frequency) {
      case "daily":
        current = new Date(current);
        current.setDate(current.getDate() + rule.interval);
        break;
      case "weekly":
        current = new Date(current);
        current.setDate(current.getDate() + 7 * rule.interval);
        break;
      case "monthly":
        current = new Date(current);
        current.setMonth(current.getMonth() + rule.interval);
        break;
      case "yearly":
        current = new Date(current);
        current.setFullYear(current.getFullYear() + rule.interval);
        break;
    }
  }

  return results;
}

/**
 * Expand all recurring events in a list for a given date range.
 */
export function expandAllRecurringEvents(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date
): CalendarEvent[] {
  return events.flatMap((event) => expandRecurringEvent(event, rangeStart, rangeEnd));
}
