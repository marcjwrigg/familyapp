"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RecurrencePicker } from "@/components/calendar/recurrence-picker";
import { parseRecurrenceRule } from "@/lib/utils/recurrence";
import type { RecurrenceRule } from "@/lib/utils/recurrence";
import type { Calendar, CalendarEvent } from "@/lib/supabase/types";

interface EventFormProps {
  event?: CalendarEvent;
  calendars: Calendar[];
  onSubmit: (data: EventFormData) => void;
  onCancel: () => void;
  defaultDate?: Date;
}

export interface EventFormData {
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  all_day: boolean;
  location: string;
  calendar_id: string;
  recurrence_rule: string | null;
}

function toDatetimeLocal(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EventForm({
  event,
  calendars,
  onSubmit,
  onCancel,
  defaultDate,
}: EventFormProps) {
  const now = defaultDate ?? new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [startTime, setStartTime] = useState(
    event ? toDatetimeLocal(new Date(event.start_time)) : toDatetimeLocal(now),
  );
  const [endTime, setEndTime] = useState(
    event
      ? toDatetimeLocal(new Date(event.end_time))
      : toDatetimeLocal(oneHourLater),
  );
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [location, setLocation] = useState(event?.location ?? "");
  const [calendarId, setCalendarId] = useState(
    event?.calendar_id ?? calendars[0]?.id ?? "",
  );
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule | null>(
    parseRecurrenceRule(event?.recurrence_rule ?? null),
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);

      if (!title.trim()) {
        setError("Title is required");
        return;
      }

      if (!calendarId) {
        setError("Please select a calendar");
        return;
      }

      let start: string;
      let end: string;

      if (allDay) {
        const startDate = startTime.split("T")[0];
        const endDate = endTime.split("T")[0];
        start = `${startDate}T00:00:00`;
        end = `${endDate}T23:59:59`;
      } else {
        start = new Date(startTime).toISOString();
        end = new Date(endTime).toISOString();
      }

      if (new Date(end) <= new Date(start)) {
        setError("End time must be after start time");
        return;
      }

      onSubmit({
        title: title.trim(),
        description: description.trim(),
        start_time: start,
        end_time: end,
        all_day: allDay,
        location: location.trim(),
        calendar_id: calendarId,
        recurrence_rule: recurrenceRule ? JSON.stringify(recurrenceRule) : null,
      });
    },
    [title, description, startTime, endTime, allDay, location, calendarId, recurrenceRule, onSubmit],
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          placeholder="Event title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          placeholder="Add a description..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </div>

      <label
        htmlFor="all-day"
        className="flex cursor-pointer items-center gap-3"
      >
        <input
          id="all-day"
          type="checkbox"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
          className="h-4 w-4 rounded border-input accent-primary"
        />
        <span className="text-sm font-medium">All day</span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="start">Start</Label>
          <Input
            id="start"
            type={allDay ? "date" : "datetime-local"}
            value={allDay ? startTime.split("T")[0] : startTime}
            onChange={(e) =>
              setStartTime(
                allDay ? `${e.target.value}T00:00` : e.target.value,
              )
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="end">End</Label>
          <Input
            id="end"
            type={allDay ? "date" : "datetime-local"}
            value={allDay ? endTime.split("T")[0] : endTime}
            onChange={(e) =>
              setEndTime(
                allDay ? `${e.target.value}T23:59` : e.target.value,
              )
            }
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="location">Location</Label>
        <Input
          id="location"
          placeholder="Add a location..."
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
      </div>

      <RecurrencePicker value={recurrenceRule} onChange={setRecurrenceRule} />

      {calendars.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="calendar">Calendar</Label>
          <Select value={calendarId} onValueChange={setCalendarId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a calendar" />
            </SelectTrigger>
            <SelectContent>
              {calendars.map((cal) => (
                <SelectItem key={cal.id} value={cal.id}>
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cal.color }}
                    />
                    {cal.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1">
          {event ? "Update" : "Create"} Event
        </Button>
      </div>
    </form>
  );
}
