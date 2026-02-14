"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, MapPin, Pencil, Trash2, AlignLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EventForm } from "@/components/calendar/event-form";
import type { EventFormData } from "@/components/calendar/event-form";
import { formatEventTime } from "@/lib/utils/dates";
import { createClient } from "@/lib/supabase/client";
import { useCalendars, useEventActions } from "@/lib/hooks/use-calendar";
import type { CalendarEvent } from "@/lib/supabase/types";

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = use(params);
  const router = useRouter();
  const supabase = createClient();
  const { calendars } = useCalendars();
  const { updateEvent, deleteEvent } = useEventActions();

  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const fetchEvent = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);

      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .eq("id", eventId)
        .single();

      if (error) throw error;
      setEvent(data);
    } catch (error) {
      console.error("Error fetching event:", error);
    } finally {
      setLoading(false);
    }
  }, [eventId, supabase]);

  useEffect(() => {
    fetchEvent();
  }, [fetchEvent]);

  const handleUpdate = async (data: EventFormData) => {
    try {
      await updateEvent(eventId, data);
      setEditDialogOpen(false);
      await fetchEvent();
    } catch (error) {
      console.error("Failed to update event:", error);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteEvent(eventId);
      router.push("/calendar");
    } catch (error) {
      console.error("Failed to delete event:", error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center p-12">
        <p className="text-sm text-muted-foreground">Event not found.</p>
      </div>
    );
  }

  const canEdit = userId === event.created_by;

  return (
    <div className="flex flex-col gap-6 p-4 pb-24">
      <PageHeader
        title={event.title}
        backHref="/calendar"
        action={
          canEdit ? (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setEditDialogOpen(true)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">
              {formatEventTime(event.start_time, event.end_time, event.all_day)}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(event.start_time).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        {event.location && (
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <p className="text-sm">{event.location}</p>
          </div>
        )}

        {event.description && (
          <div className="flex items-start gap-3">
            <AlignLeft className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <p className="whitespace-pre-wrap text-sm">{event.description}</p>
          </div>
        )}
      </div>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
          </DialogHeader>
          <EventForm
            event={event}
            calendars={calendars}
            onSubmit={handleUpdate}
            onCancel={() => setEditDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Event</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this event? This action cannot be
            undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
