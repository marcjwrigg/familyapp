"use client";

import Link from "next/link";
import { MapPin, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatEventTime } from "@/lib/utils/dates";
import type { Calendar, CalendarEvent } from "@/lib/supabase/types";

interface EventCardProps {
  event: CalendarEvent & { calendar?: Calendar };
}

export function EventCard({ event }: EventCardProps) {
  const calendarColor = event.calendar?.color ?? "#6366f1";

  return (
    <Link href={`/calendar/${event.id}`}>
      <Card className="transition-colors hover:bg-accent">
        <CardContent className="flex items-start gap-3 p-4">
          <div
            className="mt-1 h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: calendarColor }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{event.title}</p>
            <div className="mt-1 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                <span>
                  {formatEventTime(event.start_time, event.end_time, event.all_day)}
                </span>
              </div>
              {event.location && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  <span className="truncate">{event.location}</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
