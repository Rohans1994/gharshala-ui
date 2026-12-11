import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Loader2,
} from 'lucide-react';
import {
  bookFreeDemo,
  demoAddDays,
  demoTodayInIndia,
  fetchDemoSlots,
  formatDemoTime,
  getErrorMessage,
  isDemoDateSelectable,
  DEMO_BOOKING_DAYS_AHEAD,
  type DemoSlotsDay,
} from '../lib/api/index.ts';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOT_GROUPS: { label: string; from: string; to: string }[] = [
  { label: 'Morning', from: '00:00', to: '11:59' },
  { label: 'Afternoon', from: '12:00', to: '15:59' },
  { label: 'Evening', from: '16:00', to: '23:59' },
];

const monthKey = (date: string) => date.slice(0, 7);
const formatLongDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const formatMonth = (key: string) =>
  new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Days of a month as a Monday-first grid (empty strings for leading blanks). */
function monthGrid(key: string): string[] {
  const [y, m] = key.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: string[] = Array(lead).fill('');
  for (let d = 1; d <= daysInMonth; d++) cells.push(`${key}-${String(d).padStart(2, '0')}`);
  return cells;
}

function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

/**
 * "Book a free demo session" link shown directly below the walkthrough video on the landing page.
 * It opens a form (name, email, phone, calendar date and 30-minute time slot, India time) that
 * submits to POST /api/v1/demo-bookings.
 */
export const FreeDemoBooking: React.FC = () => {
  const [open, setOpen] = useState(false);
  const today = demoTodayInIndia();
  const firstMonth = monthKey(demoAddDays(today, 1));
  const lastMonth = monthKey(demoAddDays(today, DEMO_BOOKING_DAYS_AHEAD));
  const [visibleMonth, setVisibleMonth] = useState(firstMonth);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);

  const [day, setDay] = useState<DemoSlotsDay | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [booked, setBooked] = useState<{ date: string; time: string } | null>(null);

  // Open straight away when the page is visited with #book-free-demo.
  useEffect(() => {
    if (window.location.hash === '#book-free-demo') setOpen(true);
  }, []);

  const loadSlots = async (forDate: string) => {
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      setDay(await fetchDemoSlots(forDate));
    } catch (err) {
      setDay(null);
      setSlotsError(getErrorMessage(err, 'Could not load the available times. Please try again.'));
    } finally {
      setLoadingSlots(false);
    }
  };

  const pickDate = (value: string) => {
    setDate(value);
    setTime(null);
    setFormError(null);
    void loadSlots(value);
  };

  const groupedSlots = useMemo(
    () =>
      SLOT_GROUPS.map((g) => ({
        label: g.label,
        slots: (day?.slots ?? []).filter((s) => s.time >= g.from && s.time <= g.to),
      })).filter((g) => g.slots.length > 0),
    [day]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) return setFormError('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setFormError('Please enter a valid email address.');
    if (!/^(\+?91|0)?[6-9]\d{9}$/.test(phone.replace(/[\s\-().]/g, '')))
      return setFormError('Please enter a valid 10-digit Indian mobile number.');
    if (!date) return setFormError('Please choose a date in the calendar.');
    if (!time) return setFormError('Please choose a time slot.');

    setSubmitting(true);
    const res = await bookFreeDemo({ name, email, phone, date, time, website });
    setSubmitting(false);
    if (res.error) {
      setFormError(res.error);
      if (res.slotTaken) {
        setTime(null);
        void loadSlots(date);
      }
      return;
    }
    setBooked({ date, time });
  };

  const resetForAnother = () => {
    setBooked(null);
    setDate(null);
    setTime(null);
    setDay(null);
    setName('');
    setEmail('');
    setPhone('');
  };

  return (
    <section
      id="book-free-demo"
      className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] py-8 lg:py-10"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div data-no-tint className="gs-card rounded-2xl p-5 sm:p-6">
          {/* Link row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                  Prefer a guided tour? Book a free demo session
                </h2>
                <p className="text-sm text-[var(--text-muted)] mt-0.5">
                  A free 30-minute online walkthrough with our team, at a date and time that suits you.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="free-demo-form"
              className={`${open ? 'gs-btn-outline' : 'gs-btn-primary'} min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <span>{open ? 'Hide booking form' : 'Book a free demo'}</span>
              {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
            </button>
          </div>

          {open && (
            <div id="free-demo-form" className="mt-5 pt-5 border-t border-[var(--border-subtle)]">
              {booked ? (
                <div role="status" className="p-5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-display font-bold text-[var(--text-main)]">Your free demo is booked</p>
                      <p className="text-sm text-[var(--text-main)] mt-1">
                        {formatLongDate(booked.date)} at {formatDemoTime(booked.time)} (India time).
                      </p>
                      <p className="text-sm text-[var(--text-muted)] mt-1">
                        Our team will contact you on your email or phone to confirm and share the meeting link.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetForAnother}
                    className="gs-btn-outline min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Book another session
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Contact details */}
                    <div className="lg:col-span-5 space-y-4">
                      <div>
                        <label htmlFor="demo-name" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                          Full name
                        </label>
                        <input
                          id="demo-name"
                          type="text"
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          maxLength={100}
                          required
                          className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="demo-email" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                          Email
                        </label>
                        <input
                          id="demo-email"
                          type="email"
                          autoComplete="email"
                          inputMode="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="demo-phone" className="block text-xs font-semibold text-[var(--text-main)] mb-1.5">
                          Phone number
                        </label>
                        <div className="flex">
                          <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
                            +91
                          </span>
                          <input
                            id="demo-phone"
                            type="tel"
                            autoComplete="tel-national"
                            inputMode="tel"
                            placeholder="98765 43210"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            required
                            className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-r-xl text-sm"
                          />
                        </div>
                      </div>
                      {/* Honeypot: hidden from people, bots fill it in. */}
                      <div aria-hidden="true" className="hidden">
                        <label htmlFor="demo-website">Website</label>
                        <input
                          id="demo-website"
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                        />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        We use these details only to confirm your demo and send the meeting link.
                      </p>
                    </div>

                    {/* Calendar and time slots */}
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-main)] mb-1.5">Choose a date</p>
                        <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                          <div className="flex items-center justify-between mb-2">
                            <button
                              type="button"
                              onClick={() => setVisibleMonth((m) => shiftMonth(m, -1))}
                              disabled={visibleMonth <= firstMonth}
                              aria-label="Previous month"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-sm font-semibold text-[var(--text-main)]">{formatMonth(visibleMonth)}</span>
                            <button
                              type="button"
                              onClick={() => setVisibleMonth((m) => shiftMonth(m, 1))}
                              disabled={visibleMonth >= lastMonth}
                              aria-label="Next month"
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={formatMonth(visibleMonth)}>
                            {WEEKDAYS.map((w) => (
                              <span key={w} className="text-[11px] font-semibold text-[var(--text-muted)] py-1">
                                {w}
                              </span>
                            ))}
                            {monthGrid(visibleMonth).map((cell, i) => {
                              if (!cell) return <span key={`blank-${i}`} />;
                              const selectable = isDemoDateSelectable(cell);
                              const selected = cell === date;
                              return (
                                <button
                                  key={cell}
                                  type="button"
                                  onClick={() => pickDate(cell)}
                                  disabled={!selectable}
                                  aria-pressed={selected}
                                  aria-label={formatLongDate(cell)}
                                  className={`h-9 rounded-lg text-sm tabular-nums transition-colors ${
                                    selected
                                      ? 'bg-[var(--accent-teal)] text-white font-bold'
                                      : selectable
                                        ? 'text-[var(--text-main)] hover:bg-[var(--accent-teal-soft)] cursor-pointer font-medium'
                                        : 'text-[var(--text-muted)] opacity-40 cursor-not-allowed'
                                  }`}
                                >
                                  {Number(cell.slice(8))}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                          Monday to Saturday · next {DEMO_BOOKING_DAYS_AHEAD} days · India time
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[var(--text-main)] mb-1.5">Choose a time</p>
                        {!date ? (
                          <div className="h-full min-h-[120px] p-4 rounded-xl border border-dashed border-[var(--border-subtle)] flex items-center justify-center text-center text-sm text-[var(--text-muted)]">
                            <span className="inline-flex items-center gap-2">
                              <Clock className="w-4 h-4 shrink-0" />
                              Pick a date to see the free times
                            </span>
                          </div>
                        ) : loadingSlots ? (
                          <div className="min-h-[120px] flex items-center justify-center text-sm text-[var(--text-muted)]">
                            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading times…
                          </div>
                        ) : slotsError ? (
                          <div role="alert" className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-700 space-y-2">
                            <p>{slotsError}</p>
                            <button type="button" onClick={() => loadSlots(date)} className="text-xs font-semibold underline cursor-pointer">
                              Try again
                            </button>
                          </div>
                        ) : day && !day.bookable ? (
                          <p className="p-3 rounded-xl border border-[var(--border-subtle)] text-sm text-[var(--text-muted)]">{day.message}</p>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-[11px] text-[var(--text-muted)]">{formatLongDate(date)}</p>
                            {groupedSlots.map((group) => (
                              <div key={group.label}>
                                <p className="text-[11px] font-semibold text-[var(--text-muted)] mb-1">{group.label}</p>
                                <div className="grid grid-cols-3 gap-1.5">
                                  {group.slots.map((slot) => {
                                    const selected = slot.time === time;
                                    return (
                                      <button
                                        key={slot.time}
                                        type="button"
                                        onClick={() => setTime(slot.time)}
                                        disabled={!slot.available}
                                        aria-pressed={selected}
                                        title={slot.available ? undefined : 'Already booked'}
                                        className={`min-h-[36px] px-1.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                                          selected
                                            ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                            : slot.available
                                              ? 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)] cursor-pointer'
                                              : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-subtle)] line-through opacity-50 cursor-not-allowed'
                                        }`}
                                      >
                                        {formatDemoTime(slot.time)}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                            {day && day.slots.every((s) => !s.available) && (
                              <p className="text-sm text-[var(--text-muted)]">All times on this day are booked. Please pick another date.</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <p role="alert" className="flex items-start gap-2 text-sm text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-sm text-[var(--text-main)]">
                      {date && time ? (
                        <>
                          Selected: <strong>{formatLongDate(date)}</strong> at <strong>{formatDemoTime(time)}</strong> (India time)
                        </>
                      ) : (
                        <span className="text-[var(--text-muted)]">Choose a date and time for your free demo.</span>
                      )}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="gs-btn-primary min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      <span>{submitting ? 'Booking…' : 'Book free demo'}</span>
                      {!submitting && <ArrowRight className="w-4 h-4 shrink-0" />}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
