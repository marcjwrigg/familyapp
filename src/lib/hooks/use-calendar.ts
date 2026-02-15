"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { withRetry } from "@/lib/utils/retry";
import type { Calendar, CalendarEvent } from "@/lib/supabase/types";

export function useCalendars() {
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchCalendars = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await withRetry(async () =>
        await supabase
          .from("calendars")
          .select("*, calendar_members!inner(user_id)")
          .eq("calendar_members.user_id", user.id)
      );

      if (error) throw error;

      const calendarList = (data ?? []) as Calendar[];

      setCalendars(calendarList);
    } catch (error) {
      console.error("Error fetching calendars:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchCalendars();
  }, [fetchCalendars]);

  const createCalendar = useCallback(
    async (name: string, color: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: calendar, error } = await supabase
        .from("calendars")
        .insert({ name, color, created_by: user.id })
        .select()
        .single();

      if (error) throw error;

      // Add self as owner
      const { error: memberError } = await supabase
        .from("calendar_members")
        .insert({
          calendar_id: calendar.id,
          user_id: user.id,
          role: "owner" as const,
        });

      if (memberError) throw memberError;

      await fetchCalendars();
      return calendar;
    },
    [supabase, fetchCalendars],
  );

  return { calendars, loading, refetch: fetchCalendars, createCalendar };
}

export function useEvents(calendarIds: string[], month: Date) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchEvents = useCallback(async () => {
    if (calendarIds.length === 0) {
      setEvents([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
      const endOfMonth = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        0,
        23,
        59,
        59,
      );

      // Fetch events that overlap the month (handles multi-day events)
      const { data, error } = await withRetry(async () =>
        await supabase
          .from("calendar_events")
          .select("*")
          .in("calendar_id", calendarIds)
          .lte("start_time", endOfMonth.toISOString())
          .gte("end_time", startOfMonth.toISOString())
          .order("start_time", { ascending: true })
      );

      if (error) throw error;

      setEvents(data ?? []);
    } catch (error) {
      console.error("Error fetching events:", error);
    } finally {
      setLoading(false);
    }
  }, [calendarIds, month, supabase]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return { events, loading, refetch: fetchEvents };
}

export function useEventActions() {
  const supabase = createClient();

  const createEvent = useCallback(
    async (
      event: Omit<CalendarEvent, "id" | "created_at" | "updated_at" | "created_by">,
    ) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("calendar_events")
        .insert({ ...event, created_by: user.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    [supabase],
  );

  const updateEvent = useCallback(
    async (id: string, updates: Partial<CalendarEvent>) => {
      const { data, error } = await supabase
        .from("calendar_events")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    [supabase],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      const { error } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    [supabase],
  );

  return { createEvent, updateEvent, deleteEvent };
}
