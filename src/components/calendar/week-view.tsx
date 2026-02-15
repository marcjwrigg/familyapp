"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { CalendarEvent, Calendar } from "@/lib/supabase/types";

interface WeekViewProps {
  weekStart: Date;
  events: (CalendarEvent & { calendar?: Calendar })[];
  onDateSelect: (date: Date) => void;
}

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6am to 11pm
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatHour(hour: number): string {
  if (hour === 0) return "12 AM";
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return "12 PM";
  return `${hour - 12} PM`;
}

export function WeekView({ weekStart, events, onDateSelect }: WeekViewProps) {
  const today = new Date();

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [weekStart]);

  // Get events for each day that have specific times (not all day)
  const eventsByDay = useMemo(() => {
    const map = new Map<number, (CalendarEvent & { calendar?: Calendar })[]>();
    for (let i = 0; i < 7; i++) {
      const day = weekDays[i];
      const dayEvents = events.filter((e) => {
        if (e.all_day) return false;
        const start = new Date(e.start_time);
        const end = new Date(e.end_time);
        return start <= new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59) &&
               end >= new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0);
      });
      map.set(i, dayEvents);
    }
    return map;
  }, [events, weekDays]);

  // All-day events
  const allDayEvents = useMemo(() => {
    return events.filter((e) => e.all_day);
  }, [events]);

  return (
    <div className="flex flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-[3rem_repeat(7,1fr)] border-b border-border sticky top-0 bg-background z-10">
        <div /> {/* time gutter */}
        {weekDays.map((day, i) => {
          const isToday = isSameDay(day, today);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onDateSelect(day)}
              className={cn(
                "flex flex-col items-center py-2 text-center",
                isToday && "text-primary font-bold"
              )}
            >
              <span className="text-[10px] text-muted-foreground">{DAY_LABELS[i]}</span>
              <span className={cn(
                "text-sm",
                isToday && "bg-primary text-primary-foreground rounded-full w-7 h-7 flex items-center justify-center"
              )}>
                {day.getDate()}
              </span>
            </button>
          );
        })}
      </div>

      {/* All-day row */}
      {allDayEvents.length > 0 && (
        <div className="grid grid-cols-[3rem_repeat(7,1fr)] border-b border-border">
          <div className="text-[10px] text-muted-foreground p-1 text-right">All day</div>
          {weekDays.map((day, i) => {
            const dayAllDay = allDayEvents.filter((e) => {
              const start = new Date(e.start_time);
              const end = new Date(e.end_time);
              return day >= new Date(start.getFullYear(), start.getMonth(), start.getDate()) &&
                     day <= new Date(end.getFullYear(), end.getMonth(), end.getDate());
            });
            return (
              <div key={i} className="px-0.5 py-1 flex flex-col gap-0.5">
                {dayAllDay.map((e) => (
                  <div
                    key={e.id}
                    className="text-[9px] rounded px-1 py-0.5 truncate text-white"
                    style={{ backgroundColor: (e as CalendarEvent & { calendar?: Calendar }).calendar?.color ?? "#3b82f6" }}
                  >
                    {e.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Time grid */}
      <div className="overflow-y-auto max-h-[60vh]">
        <div className="grid grid-cols-[3rem_repeat(7,1fr)] relative">
          {HOURS.map((hour) => (
            <div key={hour} className="contents">
              <div className="text-[10px] text-muted-foreground text-right pr-2 h-12 -mt-2">
                {formatHour(hour)}
              </div>
              {weekDays.map((day, dayIdx) => {
                const dayEvents = eventsByDay.get(dayIdx) ?? [];
                const hourEvents = dayEvents.filter((e) => {
                  const start = new Date(e.start_time);
                  return isSameDay(start, day)
                    ? start.getHours() === hour
                    : isSameDay(day, weekDays[dayIdx]) && hour === 6; // Show at start for multi-day
                });

                return (
                  <div
                    key={`${hour}-${dayIdx}`}
                    className="border-t border-l border-border/50 h-12 relative"
                    onClick={() => onDateSelect(day)}
                  >
                    {hourEvents.map((e) => {
                      const start = new Date(e.start_time);
                      const end = new Date(e.end_time);
                      const durationMins = Math.min(
                        (end.getTime() - start.getTime()) / 60000,
                        180
                      );
                      const heightPx = Math.max((durationMins / 60) * 48, 20);
                      const topPx = (start.getMinutes() / 60) * 48;

                      return (
                        <div
                          key={e.id}
                          className="absolute left-0 right-0 mx-0.5 rounded text-[9px] text-white px-1 py-0.5 overflow-hidden z-10"
                          style={{
                            backgroundColor: (e as CalendarEvent & { calendar?: Calendar }).calendar?.color ?? "#3b82f6",
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                          }}
                        >
                          {e.title}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
