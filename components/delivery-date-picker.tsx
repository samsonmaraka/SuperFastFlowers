'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDeliveryDateLabel, getClosedSundayMessage, getDateOnlyAtUtcMidnight, isNoDeliveryDate, type SundayClosure } from '@/lib/preparation-days';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const NO_DELIVERY_TOOLTIP = 'We do not deliver on 25th and 26th December';

function toValue(date: Date) {
  return date.toISOString().split('T')[0];
}

function monthStart(value: string) {
  const date = getDateOnlyAtUtcMidnight(value) ?? new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

// A calendar in place of the browser's date box, which can't mark single days.
// It writes the chosen date to an input named deliveryDate, so the form, the
// order API and the WhatsApp order read it exactly as before. Checkout updates
// that input's min, max and data-sunday-closure (balloon and flower orders) as the cart changes;
// the calendar follows them.
export function DeliveryDatePicker({ initialMin, initialMax }: { initialMin: string; initialMax: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [min, setMin] = useState(initialMin);
  const [max, setMax] = useState(initialMax);
  const [sundayClosure, setSundayClosure] = useState<SundayClosure>();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(initialMin));
  const [tappedNoDeliveryDay, setTappedNoDeliveryDay] = useState('');

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const sync = () => {
      setMin(input.getAttribute('min') || initialMin);
      setMax(input.getAttribute('max') || initialMax);
      setSundayClosure((input.getAttribute('data-sunday-closure') as SundayClosure | null) ?? undefined);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(input, { attributes: true, attributeFilter: ['min', 'max', 'data-sunday-closure'] });
    return () => observer.disconnect();
  }, [initialMin, initialMax]);

  // Drop a chosen date the cart no longer allows, and open on the earliest month.
  useEffect(() => {
    if (value && (value < min || value > max || isNoDeliveryDate(value) || getClosedSundayMessage(value, sundayClosure))) setValue('');
    setVisibleMonth((current) => (toValue(current) < toValue(monthStart(min)) ? monthStart(min) : current));
  }, [min, max, sundayClosure, value]);

  useEffect(() => {
    inputRef.current?.setCustomValidity(value ? '' : 'Please choose a day of delivery.');
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const days = useMemo(() => {
    const year = visibleMonth.getUTCFullYear();
    const month = visibleMonth.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const leadingBlanks = (visibleMonth.getUTCDay() + 6) % 7; // weeks start on Monday
    return [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => toValue(new Date(Date.UTC(year, month, index + 1))))
    ];
  }, [visibleMonth]);

  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(visibleMonth);
  const canGoBack = toValue(visibleMonth) > toValue(monthStart(min));
  const canGoForward = toValue(new Date(Date.UTC(visibleMonth.getUTCFullYear(), visibleMonth.getUTCMonth() + 1, 1))) <= max;
  const shiftMonth = (step: number) =>
    setVisibleMonth(new Date(Date.UTC(visibleMonth.getUTCFullYear(), visibleMonth.getUTCMonth() + step, 1)));

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded border bg-white p-2 text-left"
      >
        <span className={value ? 'text-ink' : 'text-gray-500'}>{value ? formatDeliveryDateLabel(value) : 'Select a delivery date'}</span>
        <span aria-hidden="true">📅</span>
      </button>
      {/* Kept focusable (not type="hidden") so the browser's "required" check still runs. */}
      <input
        ref={inputRef}
        name="deliveryDate"
        required
        min={initialMin}
        max={initialMax}
        value={value}
        onChange={() => undefined}
        onFocus={() => setOpen(true)}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
      />
      {open ? (
        <div role="dialog" aria-label="Choose day of delivery" className="absolute z-30 mt-2 w-full max-w-sm rounded-xl border bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} disabled={!canGoBack} aria-label="Previous month" className="rounded px-2 py-1 text-lg disabled:opacity-30">‹</button>
            <span className="font-semibold text-ink">{monthLabel}</span>
            <button type="button" onClick={() => shiftMonth(1)} disabled={!canGoForward} aria-label="Next month" className="rounded px-2 py-1 text-lg disabled:opacity-30">›</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-gray-500">
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day, index) => {
              if (!day) return <span key={`blank-${index}`} />;
              const dayNumber = Number(day.slice(8));
              const outOfRange = day < min || day > max;
              // Keep the tooltip on screen for days at either edge of the week.
              const column = index % 7;
              const tooltipPosition = column <= 1 ? 'left-0' : column >= 5 ? 'right-0' : 'left-1/2 -translate-x-1/2';
              const blockedReason = isNoDeliveryDate(day) ? NO_DELIVERY_TOOLTIP : getClosedSundayMessage(day, sundayClosure);
              if (blockedReason) {
                return (
                  <span key={day} className="group relative">
                    <button
                      type="button"
                      aria-disabled="true"
                      aria-label={`${formatDeliveryDateLabel(day)}: ${blockedReason}`}
                      onClick={() => setTappedNoDeliveryDay((current) => (current === day ? '' : day))}
                      className="relative flex h-9 w-full cursor-not-allowed items-center justify-center rounded text-sm text-gray-400"
                    >
                      {dayNumber}
                      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-2xl font-bold leading-none text-red-600">✕</span>
                    </button>
                    <span
                      role="tooltip"
                      className={`pointer-events-none absolute bottom-full ${tooltipPosition} z-40 mb-1 w-max max-w-[12rem] rounded bg-ink px-2 py-1 text-xs text-white shadow group-hover:block ${tappedNoDeliveryDay === day ? 'block' : 'hidden'}`}
                    >
                      {blockedReason}
                    </span>
                  </span>
                );
              }
              const selected = day === value;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={outOfRange}
                  onClick={() => {
                    setValue(day);
                    setTappedNoDeliveryDay('');
                    setOpen(false);
                  }}
                  className={`h-9 rounded text-sm ${
                    selected ? 'bg-ink font-semibold text-white' : outOfRange ? 'cursor-not-allowed text-gray-300' : 'text-ink hover:bg-pink-100'
                  }`}
                >
                  {dayNumber}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
