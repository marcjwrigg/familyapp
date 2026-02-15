"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Plus, Users, LayoutGrid, Rows3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PageHeader } from "@/components/shared/page-header";
import { MonthView } from "@/components/calendar/month-view";
import { WeekView } from "@/components/calendar/week-view";
import { EventCard } from "@/components/calendar/event-card";
import { EventForm } from "@/components/calendar/event-form";
import { MembersDialog } from "@/components/shared/members-dialog";
import { expandAllRecurringEvents } from "@/lib/utils/recurrence";
import type { EventFormData } from "@/components/calendar/event-form";
import {
  useCalendars,
  useEvents,
  useEventActions,
} from "@/lib/hooks/use-calendar";
import { useMembers, CALENDAR_MEMBERS_CONFIG } from "@/lib/hooks/use-members";
import { parseEventLocalDate, eventSpansDay } from "@/lib/utils/dates";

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

const PRESET_COLORS = [
  "#3b82f6", // blue
  "#ef4444", // red
  "#22c55e", // green
  "#f59e0b", // amber
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#14b8a6", // teal
  "#f97316", // orange
];

export default function CalendarPage() {
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [calendarsSheetOpen, setCalendarsSheetOpen] = useState(false);
  const [managingCalendarId, setManagingCalendarId] = useState<string | null>(null);
  const [newCalendarOpen, setNewCalendarOpen] = useState(false);
  const [newCalendarName, setNewCalendarName] = useState("");
  const [newCalendarColor, setNewCalendarColor] = useState(PRESET_COLORS[0]);
  const [creatingCalendar, setCreatingCalendar] = useState(false);

  const { calendars, createCalendar } = useCalendars();
  const calendarIds = useMemo(
    () => calendars.map((c) => c.id),
    [calendars],
  );
  const { events, refetch } = useEvents(calendarIds, currentMonth);
  const { createEvent } = useEventActions();

  const eventsWithCalendar = useMemo(() => {
    const calMap = new Map(calendars.map((c) => [c.id, c]));
    // Expand recurring events for the current month range
    const rangeStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const rangeEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0, 23, 59, 59);
    const expanded = expandAllRecurringEvents(events, rangeStart, rangeEnd);
    return expanded.map((event) => ({
      ...event,
      calendar: calMap.get(event.calendar_id),
    }));
  }, [events, calendars, currentMonth]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return [];
    return eventsWithCalendar.filter((event) =>
      eventSpansDay(event, selectedDate),
    );
  }, [eventsWithCalendar, selectedDate]);

  // Week start: Sunday of the week containing selected date or today
  const weekStart = useMemo(() => {
    const ref = selectedDate ?? new Date();
    const d = new Date(ref);
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d;
  }, [selectedDate]);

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

  const goToPrevWeek = () => {
    const newDate = new Date(weekStart);
    newDate.setDate(newDate.getDate() - 7);
    setSelectedDate(newDate);
    // Update month if needed
    if (newDate.getMonth() !== currentMonth.getMonth()) {
      setCurrentMonth(new Date(newDate.getFullYear(), newDate.getMonth(), 1));
    }
  };

  const goToNextWeek = () => {
    const newDate = new Date(weekStart);
    newDate.setDate(newDate.getDate() + 7);
    setSelectedDate(newDate);
    if (newDate.getMonth() !== currentMonth.getMonth()) {
      setCurrentMonth(new Date(newDate.getFullYear(), newDate.getMonth(), 1));
    }
  };

  const handleCreateCalendar = async () => {
    if (!newCalendarName.trim()) return;
    setCreatingCalendar(true);
    try {
      await createCalendar(newCalendarName.trim(), newCalendarColor);
      setNewCalendarOpen(false);
      setNewCalendarName("");
      setNewCalendarColor(PRESET_COLORS[0]);
    } catch (error) {
      console.error("Failed to create calendar:", error);
    } finally {
      setCreatingCalendar(false);
    }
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
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewMode(viewMode === "month" ? "week" : "month")}
              title={viewMode === "month" ? "Week view" : "Month view"}
            >
              {viewMode === "month" ? <Rows3 className="h-5 w-5" /> : <LayoutGrid className="h-5 w-5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCalendarsSheetOpen(true)}
            >
              <CalendarDays className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEventDialogOpen(true)}
            >
              <Plus className="h-5 w-5" />
            </Button>
          </div>
        }
      />

      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={viewMode === "month" ? goToPrevMonth : goToPrevWeek}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <h2 className="text-base font-semibold">
          {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
        </h2>
        <Button variant="ghost" size="icon" onClick={viewMode === "month" ? goToNextMonth : goToNextWeek}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {viewMode === "month" ? (
        <MonthView
          month={currentMonth}
          events={eventsWithCalendar}
          selectedDate={selectedDate}
          onDateSelect={setSelectedDate}
        />
      ) : (
        <WeekView
          weekStart={weekStart}
          events={eventsWithCalendar}
          onDateSelect={setSelectedDate}
        />
      )}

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

      {/* Calendars management sheet */}
      <Sheet open={calendarsSheetOpen} onOpenChange={setCalendarsSheetOpen}>
        <SheetContent side="right" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Your Calendars</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-2 px-4 pb-4">
            {calendars.length > 0 ? (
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
            ) : (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No calendars yet. Create one to get started.
              </p>
            )}
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setNewCalendarOpen(true)}
            >
              <Plus className="mr-1 h-4 w-4" />
              New Calendar
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* New Calendar dialog */}
      <Dialog open={newCalendarOpen} onOpenChange={setNewCalendarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Calendar</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cal-name">Name</Label>
              <Input
                id="cal-name"
                placeholder="e.g. Family Events"
                value={newCalendarName}
                onChange={(e) => setNewCalendarName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="h-8 w-8 rounded-full border-2 transition-transform"
                    style={{
                      backgroundColor: color,
                      borderColor:
                        newCalendarColor === color
                          ? "currentColor"
                          : "transparent",
                      transform:
                        newCalendarColor === color ? "scale(1.15)" : undefined,
                    }}
                    onClick={() => setNewCalendarColor(color)}
                  />
                ))}
              </div>
            </div>
            <Button
              onClick={handleCreateCalendar}
              disabled={!newCalendarName.trim() || creatingCalendar}
            >
              {creatingCalendar ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Calendar"
              )}
            </Button>
          </div>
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
