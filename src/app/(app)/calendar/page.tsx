"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { MonthView } from "@/components/calendar/month-view";
import { EventCard } from "@/components/calendar/event-card";
import { EventForm } from "@/components/calendar/event-form";
import { MembersDialog } from "@/components/shared/members-dialog";
import type { EventFormData } from "@/components/calendar/event-form";
import {
  useCalendars,
  useEvents,
  useEventActions,
} from "@/lib/hooks/use-calendar";
import { useMembers, CALENDAR_MEMBERS_CONFIG } from "@/lib/hooks/use-members";

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function CalendarMembersDialog({
  calendarId,
  open,
  onOpenChange,
}: {
  calendarId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { members, currentUserId, isOwner, loading, addMembers, removeMember, updateRole } =
    useMembers(CALENDAR_MEMBERS_CONFIG, calendarId);

  return (
    <MembersDialog
      open={open}
      onOpenChange={onOpenChange}
      members={members}
      currentUserId={currentUserId}
      isOwner={isOwner}
      loading={loading}
      onAddMembers={addMembers}
      onRemoveMember={removeMember}
      onUpdateRole={updateRole}
      availableRoles={CALENDAR_MEMBERS_CONFIG.allRoles}
    />
  );
}

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [managingCalendarId, setManagingCalendarId] = useState<string | null>(null);

  const { calendars } = useCalendars();
  const calendarIds = useMemo(
    () => calendars.map((c) => c.id),
    [calendars],
  );
  const { events, refetch } = useEvents(calendarIds, currentMonth);
  const { createEvent } = useEventActions();

  const eventsWithCalendar = useMemo(() => {
    const calMap = new Map(calendars.map((c) => [c.id, c]));
    return events.map((event) => ({
      ...event,
      calendar: calMap.get(event.calendar_id),
    }));
  }, [events, calendars]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return [];
    return eventsWithCalendar.filter((event) =>
      isSameDay(new Date(event.start_time), selectedDate),
    );
  }, [eventsWithCalendar, selectedDate]);

  const goToPrevMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
    );
  };

  const goToNextMonth = () => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
    );
  };

  const handleCreateEvent = async (data: EventFormData) => {
    try {
      await createEvent(data);
      setEventDialogOpen(false);
      await refetch();
    } catch (error) {
      console.error("Failed to create event:", error);
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 pb-24">
      <PageHeader
        title="Calendar"
        action={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEventDialogOpen(true)}
          >
            <Plus className="h-5 w-5" />
          </Button>
        }
      />

      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={goToPrevMonth}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <h2 className="text-base font-semibold">
          {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </h2>
        <Button variant="ghost" size="icon" onClick={goToNextMonth}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      <MonthView
        month={currentMonth}
        events={events}
        selectedDate={selectedDate}
        onDateSelect={setSelectedDate}
      />

      {selectedDate && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              {selectedDate.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEventDialogOpen(true)}
            >
              <Plus className="mr-1 h-4 w-4" />
              Add Event
            </Button>
          </div>
          {selectedDayEvents.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No events on this day.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {selectedDayEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Calendars section */}
      {calendars.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Your Calendars</h3>
          <div className="flex flex-col gap-1">
            {calendars.map((cal) => (
              <div
                key={cal.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2"
              >
                <div
                  className="h-3 w-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: cal.color }}
                />
                <span className="text-sm flex-1 truncate">{cal.name}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setManagingCalendarId(cal.id)}
                >
                  <Users className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={eventDialogOpen} onOpenChange={setEventDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Event</DialogTitle>
          </DialogHeader>
          <EventForm
            calendars={calendars}
            defaultDate={selectedDate ?? undefined}
            onSubmit={handleCreateEvent}
            onCancel={() => setEventDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {managingCalendarId && (
        <CalendarMembersDialog
          calendarId={managingCalendarId}
          open={true}
          onOpenChange={(open) => {
            if (!open) setManagingCalendarId(null);
          }}
        />
      )}
    </div>
  );
}
