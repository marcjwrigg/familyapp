"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { eventSpansDay } from "@/lib/utils/dates";
import type { CalendarEvent, Calendar } from "@/lib/supabase/types";

interface MonthViewProps {
  month: Date;
  events: (CalendarEvent & { calendar?: Calendar })[];
  selectedDate: Date | null;
  onDateSelect: (date: Date) => void;
}

const DAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function MonthView({
  month,
  events,
  selectedDate,
  onDateSelect,
}: MonthViewProps) {
  const today = new Date();

  const calendarDays = useMemo(() => {
    const year = month.getFullYear();
    const mo = month.getMonth();
    const firstDay = new Date(year, mo, 1);
    const lastDay = new Date(year, mo + 1, 0);
    const startOffset = firstDay.getDay();
    const totalDays = lastDay.getDate();

    const days: { date: Date; isCurrentMonth: boolean }[] = [];

    // Previous month filler days
    for (let i = startOffset - 1; i >= 0; i--) {
      const date = new Date(year, mo, -i);
      days.push({ date, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      days.push({ date: new Date(year, mo, d), isCurrentMonth: true });
    }

    // Next month filler days to complete the grid
    const remaining = 7 - (days.length % 7);
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        days.push({
          date: new Date(year, mo + 1, i),
          isCurrentMonth: false,
        });
      }
    }

    return days;
  }, [month]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const day of calendarDays) {
      const key = `${day.date.getFullYear()}-${day.date.getMonth()}-${day.date.getDate()}`;
      const dayEvents = events.filter((event) => eventSpansDay(event, day.date));
      if (dayEvents.length > 0) {
        map.set(key, dayEvents);
      }
    }
    return map;
  }, [events, calendarDays]);

  return (
    <div className="w-full">
      <div className="grid grid-cols-7 gap-0">
        {DAY_HEADERS.map((day) => (
          <div
            key={day}
            className="py-2 text-center text-xs font-medium text-muted-foreground"
          >
            {day}
          </div>
        ))}
        {calendarDays.map(({ date, isCurrentMonth }, index) => {
          const isToday = isSameDay(date, today);
          const isSelected = selectedDate ? isSameDay(date, selectedDate) : false;
          const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
          const dayEvents = eventsByDay.get(dayKey) ?? [];

          return (
            <button
              key={index}
              type="button"
              onClick={() => onDateSelect(date)}
              className={cn(
                "flex flex-col items-center gap-1 py-2 text-sm transition-colors",
                !isCurrentMonth && "text-muted-foreground/40",
                isCurrentMonth && "text-foreground",
                isToday && !isSelected && "font-bold text-primary",
                isSelected &&
                  "rounded-lg bg-primary text-primary-foreground font-semibold",
              )}
            >
              <span>{date.getDate()}</span>
              {dayEvents.length > 0 && (
                <div className="flex gap-0.5">
                  {dayEvents.slice(0, 3).map((event, i) => {
                    const calColor = (event as CalendarEvent & { calendar?: Calendar }).calendar?.color;
                    return (
                      <div
                        key={i}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isSelected ? "bg-primary-foreground" : !calColor && "bg-primary",
                        )}
                        style={!isSelected && calColor ? { backgroundColor: calColor } : undefined}
                      />
                    );
                  })}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
