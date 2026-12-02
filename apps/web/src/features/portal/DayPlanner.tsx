"use client";

import { useId, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Plus, RotateCcw, Sun, Trash2, X, CalendarOff } from "lucide-react";
import { adminButton, adminInput, errorMessage, ErrorState, FormError, FormField, Modal, Skeleton } from "@/components/admin/ui";
import { cn } from "@/lib/cn";
import {
  addDays,
  addMonths,
  dayKey,
  formatDayShort,
  lahoreIso,
  minuteLabel,
  monthGrid,
  monthKey,
  monthLabel,
  todayKey,
  weekday,
  WEEKDAYS_MONDAY_FIRST,
} from "@/lib/dates";
import {
  type CalendarView,
  type HoursRange,
  useProviderCalendar,
  useResetDays,
  useSetDayHours,
  useTakeDaysOff,
} from "./api";

// Patients can book up to 60 days ahead, so that's as far as planning goes.
const HORIZON_DAYS = 60;

type DayInfo = {
  hours: HoursRange[];
  own: boolean; // Planned for this date, not the usual weekly hours.
  off: boolean;
  partlyBlocked: boolean;
  visits: number;
};

function dayInfo(view: CalendarView | undefined, day: string): DayInfo {
  if (!view) return { hours: [], own: false, off: false, partlyBlocked: false, visits: 0 };
  const own = view.day_hours.filter((row) => row.day === day);
  const hours = own.length ? own : view.weekly_hours.filter((row) => row.day_of_week === weekday(day));
  const dayStart = new Date(lahoreIso(day, 0));
  const dayEnd = new Date(lahoreIso(addDays(day, 1), 0));
  const blocks = view.time_off.filter((item) => new Date(item.start_at) < dayEnd && new Date(item.end_at) > dayStart);
  const off = blocks.some((item) => new Date(item.start_at) <= dayStart && new Date(item.end_at) >= dayEnd);
  const visits = view.events.filter(
    (event) => dayKey(event.start_at) === day && !["CANCELLED", "NO_SHOW"].includes(event.status),
  ).length;
  return { hours, own: own.length > 0, off, partlyBlocked: !off && blocks.length > 0, visits };
}

export function hoursLabel(hours: HoursRange[]) {
  return hours.map((range) => `${minuteLabel(range.start_minute)} to ${range.end_minute === 1440 ? "midnight" : minuteLabel(range.end_minute)}`).join(", ");
}

/**
 * The physio picks dates on a month calendar, then chooses what those dates should be: working
 * hours, a day off, or back to their usual weekly hours. Two taps for the common case.
 */
export function DayPlanner() {
  const today = todayKey();
  const lastDay = addDays(today, HORIZON_DAYS);
  const [month, setMonth] = useState(monthKey(today));
  const grid = monthGrid(month);
  const calendar = useProviderCalendar(grid[0], 42);
  const reset = useResetDays();
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<"hours" | "off" | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const selectable = (day: string) => day >= today && day <= lastDay;
  const toggle = (day: string) => {
    setDone(null);
    setSelected((list) => (list.includes(day) ? list.filter((item) => item !== day) : [...list, day].sort()));
  };
  // Tapping "Sun" picks every Sunday of the month at once, e.g. to take all Sundays off.
  const toggleWeekday = (column: number) => {
    setDone(null);
    const days = grid.filter((day, index) => index % 7 === column && monthKey(day) === month && selectable(day));
    const allIn = days.length > 0 && days.every((day) => selected.includes(day));
    setSelected((list) =>
      allIn ? list.filter((day) => !days.includes(day)) : [...new Set([...list, ...days])].sort(),
    );
  };
  const finish = (message: string) => {
    setSelected([]);
    setDialog(null);
    setDone(message);
  };
  const count = selected.length;
  const datesText = count === 1 ? formatDayShort(selected[0]) : `${count} dates`;

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-1 gap-2 text-sm text-stone-700 sm:grid-cols-2">
        <li className="flex gap-2.5 rounded-lg bg-brand-50 p-3 ring-1 ring-brand-100">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">1</span>
          <span>
            <strong>Tap the dates</strong> you want to change. Tap a day name like &quot;Sun&quot; to pick every one of them this month.
          </span>
        </li>
        <li className="flex gap-2.5 rounded-lg bg-brand-50 p-3 ring-1 ring-brand-100">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">2</span>
          <span>
            Choose <strong>Set working hours</strong> or <strong>Day off</strong> at the bottom. Patients only see times you work.
          </span>
        </li>
      </ol>

      {done ? (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-brand-50 p-3 text-sm font-medium text-brand-900 ring-1 ring-brand-200">
          <Check className="size-4" aria-hidden="true" />
          {done}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= monthKey(today)}
          onClick={() => setMonth(addMonths(month, -1))}
          className={adminButton("secondary", "w-9 px-0")}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <h2 className="text-lg font-semibold text-stone-900" aria-live="polite">
          {monthLabel(month)}
        </h2>
        <button
          type="button"
          aria-label="Next month"
          disabled={addMonths(month, 1) > monthKey(lastDay)}
          onClick={() => setMonth(addMonths(month, 1))}
          className={adminButton("secondary", "w-9 px-0")}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      {calendar.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : calendar.isError ? (
        <ErrorState onRetry={() => void calendar.refetch()} />
      ) : (
        <div className="rounded-xl bg-white p-2 ring-1 ring-stone-200 sm:p-3">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {WEEKDAYS_MONDAY_FIRST.map((name, column) => (
              <button
                key={name}
                type="button"
                onClick={() => toggleWeekday(column)}
                aria-label={`Pick every ${name} in ${monthLabel(month)}`}
                className="rounded-md py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
              >
                {name}
              </button>
            ))}
            {grid.map((day) => {
              const info = dayInfo(calendar.data, day);
              const inMonth = monthKey(day) === month;
              const open = selectable(day);
              const isSelected = selected.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={!open}
                  aria-pressed={isSelected}
                  aria-label={`${formatDayShort(day)}: ${
                    info.off ? "day off" : info.hours.length ? hoursLabel(info.hours) : "not working"
                  }${info.visits ? `, ${info.visits} visits` : ""}`}
                  onClick={() => toggle(day)}
                  className={cn(
                    "relative flex min-h-16 flex-col items-start gap-1 rounded-lg p-1.5 text-start ring-1 transition sm:min-h-24 sm:p-2",
                    !inMonth && "opacity-40",
                    !open && "cursor-not-allowed bg-stone-50 text-stone-400 ring-stone-100",
                    open && !isSelected && "bg-white ring-stone-200 hover:ring-brand-400",
                    isSelected && "bg-brand-50 ring-2 ring-brand-600",
                    open && info.off && !isSelected && "bg-[repeating-linear-gradient(135deg,var(--color-stone-100),var(--color-stone-100)_6px,white_6px,white_12px)]",
                  )}
                >
                  <span className={cn("text-sm font-semibold", day === today ? "text-brand-700" : "text-stone-900", !open && "text-stone-400")}>
                    {Number(day.slice(8))}
                  </span>
                  {isSelected ? (
                    <span className="absolute end-1 top-1 grid size-5 place-items-center rounded-full bg-brand-700 text-white">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                  ) : null}
                  {open ? <DayStatus info={info} /> : null}
                </button>
              );
            })}
          </div>
          <Legend />
        </div>
      )}

      {count > 0 ? (
        <div className="sticky bottom-3 z-20 rounded-xl bg-stone-900 p-3 text-white shadow-lg sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="me-auto text-sm font-semibold">
              {datesText} selected
            </p>
            <button type="button" onClick={() => setSelected([])} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-stone-300 hover:bg-white/10">
              <X className="size-4" aria-hidden="true" />
              Clear
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setDialog("hours")} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-2 text-sm font-semibold text-white hover:bg-brand-700 sm:px-4 sm:text-base">
              <Clock className="hidden size-4 sm:block" aria-hidden="true" />
              <span className="sm:hidden">Set hours</span>
              <span className="hidden sm:inline">Set working hours</span>
            </button>
            <button type="button" onClick={() => setDialog("off")} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-white px-2 text-sm font-semibold text-stone-900 hover:bg-stone-100 sm:px-4 sm:text-base">
              <CalendarOff className="hidden size-4 sm:block" aria-hidden="true" />
              Day off
            </button>
            <button
              type="button"
              disabled={reset.isPending}
              onClick={() => reset.mutate(selected, { onSuccess: () => finish(`${datesText} back to your usual weekly hours.`) })}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/10 disabled:opacity-60 sm:px-4 sm:text-base"
            >
              <RotateCcw className="hidden size-4 sm:block" aria-hidden="true" />
              {reset.isPending ? "Saving..." : "Usual hours"}
            </button>
          </div>
          {reset.isError ? <p className="mt-2 text-sm text-red-300">{errorMessage(reset.error)}</p> : null}
        </div>
      ) : null}

      {dialog === "hours" ? (
        <HoursDialog days={selected} onClose={() => setDialog(null)} onDone={(text) => finish(`${datesText}: ${text}.`)} />
      ) : null}
      {dialog === "off" ? <DaysOffDialog days={selected} onClose={() => setDialog(null)} onDone={() => finish(`${datesText} marked as day off.`)} /> : null}
    </div>
  );
}

function shortTime(minute: number) {
  return minuteLabel(minute).replace(":00", "");
}

function DayStatus({ info }: { info: DayInfo }) {
  if (info.off) {
    return <span className="text-[11px] font-semibold text-stone-600 sm:text-xs">Day off</span>;
  }
  return (
    <>
      {info.hours.length ? (
        <span
          className={cn(
            "rounded px-1 text-[10px] leading-4 font-medium sm:text-xs",
            info.own ? "bg-violet-100 text-violet-900" : "bg-brand-100 text-brand-900",
          )}
        >
          <span className="sm:hidden">{shortTime(info.hours[0].start_minute)}</span>
          <span className="hidden sm:inline">
            {shortTime(info.hours[0].start_minute)}–{shortTime(info.hours[0].end_minute)}
            {info.hours.length > 1 ? ` +${info.hours.length - 1}` : ""}
          </span>
        </span>
      ) : (
        <span className="text-[10px] text-stone-400 sm:text-xs">Not working</span>
      )}
      {info.partlyBlocked ? <span className="text-[10px] text-stone-500 sm:text-xs">Part blocked</span> : null}
      {info.visits ? (
        <span className="mt-auto inline-flex items-center gap-1 text-[10px] font-medium text-brand-800 sm:text-xs">
          <span className="size-1.5 rounded-full bg-brand-600" />
          {info.visits}
          <span className="hidden sm:inline">{info.visits === 1 ? " visit" : " visits"}</span>
        </span>
      ) : null}
    </>
  );
}

function Legend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-stone-600">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-brand-100 ring-1 ring-brand-300" /> Usual weekly hours
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-violet-100 ring-1 ring-violet-300" /> Hours set for that date
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-[repeating-linear-gradient(135deg,var(--color-stone-200),var(--color-stone-200)_2px,white_2px,white_4px)] ring-1 ring-stone-300" /> Day off
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-brand-600" /> Booked visits
      </li>
    </ul>
  );
}

const PRESETS: { label: string; hours: HoursRange[] }[] = [
  { label: "Morning", hours: [{ start_minute: 9 * 60, end_minute: 13 * 60 }] },
  { label: "Afternoon", hours: [{ start_minute: 14 * 60, end_minute: 18 * 60 }] },
  { label: "Evening", hours: [{ start_minute: 17 * 60, end_minute: 21 * 60 }] },
  { label: "Full day", hours: [{ start_minute: 9 * 60, end_minute: 21 * 60 }] },
  {
    label: "Morning + evening",
    hours: [
      { start_minute: 9 * 60, end_minute: 13 * 60 },
      { start_minute: 17 * 60, end_minute: 21 * 60 },
    ],
  },
];

const START_TIMES = Array.from({ length: 37 }, (_, index) => 360 + index * 30); // 6am to 12am.

function HoursDialog({ days, onClose, onDone }: { days: string[]; onClose: () => void; onDone: (text: string) => void }) {
  const id = useId();
  const save = useSetDayHours();
  const [hours, setHours] = useState<HoursRange[]>(PRESETS[0].hours);
  const [invalid, setInvalid] = useState<string | null>(null);
  const preset = PRESETS.find((item) => JSON.stringify(item.hours) === JSON.stringify(hours));

  const update = (index: number, change: Partial<HoursRange>) =>
    setHours((list) => list.map((range, i) => (i === index ? { ...range, ...change } : range)));

  const onSave = () => {
    const sorted = [...hours].sort((a, b) => a.start_minute - b.start_minute);
    if (sorted.some((range) => range.end_minute <= range.start_minute)) {
      setInvalid("Each end time must be after its start time.");
      return;
    }
    if (sorted.some((range, index) => index > 0 && range.start_minute < sorted[index - 1].end_minute)) {
      setInvalid("The times overlap. Change one of them.");
      return;
    }
    setInvalid(null);
    save.mutate({ days, hours: sorted }, { onSuccess: () => onDone(hoursLabel(sorted)) });
  };

  return (
    <Modal title={`Working hours for ${days.length === 1 ? formatDayShort(days[0]) : `${days.length} dates`}`} onClose={onClose}>
      <div className="space-y-5">
        <div>
          <p className="text-sm font-medium text-stone-900">Pick a time</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PRESETS.map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={preset === item}
                onClick={() => setHours(item.hours)}
                className={cn(
                  "rounded-lg p-2.5 text-start ring-1 transition",
                  preset === item ? "bg-brand-50 ring-2 ring-brand-600" : "ring-stone-200 hover:bg-stone-50",
                )}
              >
                <span className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
                  <Sun className="size-3.5 text-amber-500" aria-hidden="true" />
                  {item.label}
                </span>
                <span className="text-xs text-stone-600">{hoursLabel(item.hours)}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-stone-900">Or set your own times</p>
          <ul className="mt-2 space-y-2">
            {hours.map((range, index) => (
              <li key={index} className="flex items-center gap-2">
                <select
                  aria-label={`Start time ${index + 1}`}
                  value={range.start_minute}
                  onChange={(e) => update(index, { start_minute: Number(e.target.value) })}
                  className={adminInput}
                >
                  {START_TIMES.slice(0, -1).map((minute) => (
                    <option key={minute} value={minute}>
                      {minuteLabel(minute)}
                    </option>
                  ))}
                </select>
                <span className="text-sm text-stone-500">to</span>
                <select
                  aria-label={`End time ${index + 1}`}
                  value={range.end_minute}
                  onChange={(e) => update(index, { end_minute: Number(e.target.value) })}
                  className={adminInput}
                >
                  {START_TIMES.slice(1).map((minute) => (
                    <option key={minute} value={minute}>
                      {minute === 1440 ? "Midnight" : minuteLabel(minute)}
                    </option>
                  ))}
                </select>
                {hours.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove time ${index + 1}`}
                    onClick={() => setHours((list) => list.filter((_, i) => i !== index))}
                    className={adminButton("ghost", "w-9 shrink-0 px-0")}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {hours.length < 4 ? (
            <button
              type="button"
              onClick={() => {
                const last = hours[hours.length - 1];
                const start = Math.min(last.end_minute + 60, 22 * 60);
                setHours([...hours, { start_minute: start, end_minute: Math.min(start + 120, 1440) }]);
              }}
              className={adminButton("ghost", "mt-2")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add another time
            </button>
          ) : null}
        </div>

        <p id={`${id}-summary`} className="rounded-lg bg-stone-50 p-3 text-sm text-stone-700 ring-1 ring-stone-200">
          Patients can book you <strong>{hoursLabel(hours)}</strong> on{" "}
          {days.length === 1 ? formatDayShort(days[0]) : `these ${days.length} dates`}. Other dates keep your usual hours. Visits already booked stay.
        </p>
        <FormError message={invalid ?? (save.isError ? errorMessage(save.error) : null)} />
        <button type="button" disabled={save.isPending} onClick={onSave} aria-describedby={`${id}-summary`} className={adminButton("primary", "w-full")}>
          {save.isPending ? "Saving..." : "Save hours"}
        </button>
      </div>
    </Modal>
  );
}

function DaysOffDialog({ days, onClose, onDone }: { days: string[]; onClose: () => void; onDone: () => void }) {
  const id = useId();
  const save = useTakeDaysOff();
  const [reason, setReason] = useState("");
  return (
    <Modal title={`Day off: ${days.length === 1 ? formatDayShort(days[0]) : `${days.length} dates`}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-stone-600">
          Patients can&apos;t book you on {days.length === 1 ? "this date" : "these dates"}. If you already have a visit on one of them, cancel or move it first.
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {days.map((day) => (
            <li key={day} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
              {formatDayShort(day)}
            </li>
          ))}
        </ul>
        <FormField id={`${id}-reason`} label="Note for yourself (optional)" hint="e.g. Leave, wedding. Patients don't see this.">
          <input id={`${id}-reason`} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} className={adminInput} />
        </FormField>
        <FormError message={save.isError ? errorMessage(save.error) : null} />
        <button
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate({ days, reason: reason.trim() || undefined }, { onSuccess: onDone })}
          className={adminButton("primary", "w-full")}
        >
          {save.isPending ? "Saving..." : "Mark as day off"}
        </button>
      </div>
    </Modal>
  );
}
