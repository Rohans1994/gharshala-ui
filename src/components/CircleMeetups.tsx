import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, CalendarPlus, Clock, Flag, Loader2, MapPin, Pencil, Users, X, XCircle } from 'lucide-react';
import {
  CIRCLE_STAGE_LABELS,
  RSVP_BLOCKED_TEXT,
  VENUE_TYPE_LABELS,
  cancelMeetup,
  createMeetup,
  fetchCircleMeetups,
  rsvpMeetup,
  updateMeetup,
  type CircleStage,
  type Meetup,
  type MeetupForm,
  type MeetupList,
  type VenueType,
} from '../lib/api/index.ts';
import { CircleFeedReportDialog, type ReportTarget } from './CircleFeedReportDialog';

const TZ = 'Asia/Kolkata';

export function formatMeetupWhen(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const day = start.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
  const time = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
  const sameDay = start.toDateString() === end.toDateString();
  return sameDay ? `${day} · ${time(start)} – ${time(end)}` : `${day} ${time(start)} – ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: TZ })} ${time(end)}`;
}

const childrenLabel = (n: number) => (n === 0 ? 'no children' : n === 1 ? '1 child' : `${n} children`);
const CHILD_OPTIONS = Array.from({ length: 11 }, (_, i) => i);
const STAGES: CircleStage[] = ['LEVEL_A', 'LEVEL_B', 'LEVEL_C', 'SECONDARY_10'];
const DURATIONS = [
  [30, '30 minutes'],
  [60, '1 hour'],
  [90, '1½ hours'],
  [120, '2 hours'],
  [180, '3 hours'],
  [240, '4 hours'],
  [360, '6 hours'],
] as const;

// ---------------------------------------------------------------------------------------------
// Create / edit form
// ---------------------------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

interface MeetupFormDialogProps {
  circleId: string;
  existing?: Meetup;
  onClose: () => void;
  onSaved: (meetup: Meetup) => void;
}

const MeetupFormDialog: React.FC<MeetupFormDialogProps> = ({ circleId, existing, onClose, onSaved }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const tomorrow = new Date(Date.now() + 86_400_000);
  const startDefault = existing ? new Date(existing.startsAt) : new Date(tomorrow.setHours(10, 0, 0, 0));
  const durationDefault = existing
    ? Math.round((new Date(existing.endsAt).getTime() - new Date(existing.startsAt).getTime()) / 60_000)
    : 120;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [date, setDate] = useState(localDate(startDefault));
  const [time, setTime] = useState(localTime(startDefault));
  const [duration, setDuration] = useState(durationDefault);
  const [venueType, setVenueType] = useState<VenueType>(existing?.venueType ?? 'park');
  const [venueName, setVenueName] = useState(existing?.venueName ?? '');
  const [venueArea, setVenueArea] = useState(existing?.venueArea ?? '');
  const [venueAddress, setVenueAddress] = useState(existing?.venueAddress ?? '');
  const [stages, setStages] = useState<CircleStage[]>(existing?.stages ?? []);
  const [maxFamilies, setMaxFamilies] = useState(existing?.maxFamilies ?? 10);
  const [whatToBring, setWhatToBring] = useState(existing?.whatToBring ?? '');
  const [publicConfirmed, setPublicConfirmed] = useState(Boolean(existing));
  const [organiserChildren, setOrganiserChildren] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('input')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const start = new Date(`${date}T${time}`);
    if (Number.isNaN(start.getTime())) return setError('Please choose a valid date and time.');
    if (start.getTime() < Date.now() + 60 * 60_000) return setError('Meetups must start at least 1 hour from now.');
    if (!publicConfirmed) return setError('Please confirm the venue is a public place.');
    const form: MeetupForm = {
      title,
      description: description || null,
      startsAt: start.toISOString(),
      durationMinutes: duration,
      venueType,
      venueName,
      venueArea,
      venueAddress: venueAddress || null,
      publicPlaceConfirmed: publicConfirmed,
      stages,
      maxFamilies,
      whatToBring: whatToBring || null,
    };
    setSaving(true);
    setError('');
    const res = existing
      ? await updateMeetup(circleId, existing.id, form)
      : await createMeetup(circleId, { ...form, organiserChildren });
    setSaving(false);
    if (res.error || !res.data) return setError(res.error || 'Could not save the meetup.');
    onSaved(res.data);
  };

  const field = 'gs-input mt-1 w-full h-10 rounded-xl px-3 text-sm font-normal';
  const label = 'block text-sm font-semibold text-[var(--text-main)]';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-2xl shadow-xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 id={titleId} className="font-display text-xl font-bold text-[var(--text-main)]">
            {existing ? 'Edit meetup' : 'Organise a meetup'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-[var(--bg-canvas)]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className={label}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="Saturday morning park meetup" className={field} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className={label}>
              Date
              <input type="date" value={date} min={localDate(new Date())} onChange={(e) => setDate(e.target.value)} required className={field} />
            </label>
            <label className={label}>
              Start time
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className={field} />
            </label>
            <label className={label}>
              Duration
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={field}>
                {DURATIONS.map(([m, l]) => (
                  <option key={m} value={m}>
                    {l}
                  </option>
                ))}
                {!DURATIONS.some(([m]) => m === duration) && <option value={duration}>{duration} minutes</option>}
              </select>
            </label>
          </div>

          <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-3">
            <legend className="px-1 text-sm font-semibold text-[var(--text-main)]">Venue (public places only)</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className={label}>
                Kind of place
                <select value={venueType} onChange={(e) => setVenueType(e.target.value as VenueType)} className={field}>
                  {(Object.keys(VENUE_TYPE_LABELS) as VenueType[]).map((v) => (
                    <option key={v} value={v}>
                      {VENUE_TYPE_LABELS[v]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={label}>
                Venue name
                <input value={venueName} onChange={(e) => setVenueName(e.target.value)} maxLength={120} required placeholder="Joggers Park" className={field} />
              </label>
              <label className={label}>
                Area / locality <span className="font-normal text-[var(--text-muted)]">(shown to all members)</span>
                <input value={venueArea} onChange={(e) => setVenueArea(e.target.value)} maxLength={120} required placeholder="Bhandup West" className={field} />
              </label>
              <label className={label}>
                Exact spot <span className="font-normal text-[var(--text-muted)]">(only families going see it)</span>
                <input value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} maxLength={300} placeholder="Near the main gate" className={field} />
              </label>
            </div>
            <label className="flex items-start gap-2 text-sm text-[var(--text-main)]">
              <input type="checkbox" checked={publicConfirmed} onChange={(e) => setPublicConfirmed(e.target.checked)} className="mt-0.5" />
              This is a public place (not someone’s home).
            </label>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className={label}>
              Maximum families
              <input
                type="number"
                min={2}
                max={100}
                value={maxFamilies}
                onChange={(e) => setMaxFamilies(Number(e.target.value))}
                required
                className={field}
              />
            </label>
            {!existing && (
              <label className={label}>
                Children you’re bringing
                <select value={organiserChildren} onChange={(e) => setOrganiserChildren(Number(e.target.value))} className={field}>
                  {CHILD_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? 'None (just me)' : childrenLabel(n)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-[var(--text-main)]">
              Best for <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {STAGES.map((s) => (
                <label
                  key={s}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    stages.includes(s) ? 'border-[var(--accent-teal)] bg-[var(--accent-teal-soft)]' : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={stages.includes(s)}
                    onChange={(e) => setStages((prev) => (e.target.checked ? [...prev, s] : prev.filter((x) => x !== s)))}
                  />
                  {CIRCLE_STAGE_LABELS[s]}
                </label>
              ))}
            </div>
          </fieldset>

          <label className={label}>
            Description <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3} className="gs-input mt-1 w-full rounded-xl px-3 py-2 text-sm font-normal" />
          </label>
          <label className={label}>
            What to bring <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            <input value={whatToBring} onChange={(e) => setWhatToBring(e.target.value)} maxLength={500} placeholder="Water, a mat, sketchbooks" className={field} />
          </label>

          {error && (
            <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onClose} className="gs-btn-outline min-h-[40px] px-4 rounded-xl text-sm font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="gs-btn-primary min-h-[40px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} {existing ? 'Save changes' : 'Create meetup'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Meetup card
// ---------------------------------------------------------------------------------------------

interface MeetupCardProps {
  meetup: Meetup;
  onChanged: (meetup: Meetup) => void;
  onEdit: (meetup: Meetup) => void;
  onReport: (target: ReportTarget) => void;
  onOpenAccount?: () => void;
}

export const MeetupCard: React.FC<MeetupCardProps> = ({ meetup, onChanged, onEdit, onReport, onOpenAccount }) => {
  const [children, setChildren] = useState(meetup.myRsvp?.childrenCount ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const childrenId = useId();

  const status = meetup.myRsvp?.status ?? null;
  const attending = status === 'going' || status === 'waitlist';
  const full = meetup.goingFamilies >= meetup.maxFamilies;
  const ended = new Date(meetup.endsAt).getTime() < Date.now();
  const cancelled = meetup.status === 'cancelled';

  const rsvp = async (next: 'going' | 'not_going', count = children) => {
    setBusy(true);
    setError('');
    const res = await rsvpMeetup(meetup.circleId, meetup.id, next, count);
    setBusy(false);
    if (res.error || !res.data) return setError(res.error || 'Could not save your RSVP.');
    onChanged(res.data);
  };

  const doCancel = async () => {
    setBusy(true);
    setError('');
    const res = await cancelMeetup(meetup.circleId, meetup.id, cancelReason.trim() || undefined);
    setBusy(false);
    if (res.error || !res.data) return setError(res.error || 'Could not cancel the meetup.');
    setConfirmCancel(false);
    onChanged(res.data);
  };

  const others = meetup.attendees.filter((a) => !a.isMe);

  return (
    <li className={`gs-card rounded-2xl p-4 sm:p-5 space-y-3 ${cancelled ? 'opacity-90' : ''}`}>
      {cancelled && (
        <p className="text-sm rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 inline-flex items-start gap-2 w-full">
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Cancelled.</strong>
            {meetup.cancelledReason ? ` ${meetup.cancelledReason}` : ''}
          </span>
        </p>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className={`font-display text-lg font-bold text-[var(--text-main)] ${cancelled ? 'line-through' : ''}`}>{meetup.title}</h3>
          <p className="text-sm text-[var(--text-main)] inline-flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[var(--accent-teal)] shrink-0" aria-hidden="true" />
            {formatMeetupWhen(meetup.startsAt, meetup.endsAt)}
          </p>
          <p className="text-sm text-[var(--text-main)] inline-flex items-start gap-1.5">
            <MapPin className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {meetup.venueName} · {meetup.venueArea}{' '}
              <span className="text-xs text-[var(--text-muted)]">({VENUE_TYPE_LABELS[meetup.venueType]})</span>
              {meetup.venueAddress && <span className="block text-xs text-[var(--text-muted)]">{meetup.venueAddress}</span>}
              {meetup.addressHidden && (
                <span className="block text-xs text-[var(--text-muted)]">The exact spot is shown once you’re going.</span>
              )}
            </span>
          </p>
        </div>
        {meetup.editedAt && !cancelled && (
          <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">Updated</span>
        )}
      </div>

      {meetup.stages.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">Best for:</span>
          {meetup.stages.map((s) => (
            <span key={s} className="px-2 py-0.5 rounded-md bg-[var(--accent-teal-soft)] text-[var(--accent-teal-hover)] text-[11px] font-semibold">
              {CIRCLE_STAGE_LABELS[s]}
            </span>
          ))}
        </div>
      )}
      {meetup.description && <p className="text-sm text-[var(--text-muted)] whitespace-pre-wrap break-words">{meetup.description}</p>}
      {meetup.whatToBring && (
        <p className="text-xs text-[var(--text-main)]">
          <strong>Bring:</strong> {meetup.whatToBring}
        </p>
      )}

      <div className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2 space-y-1">
        <p className="text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[var(--accent-teal)]" aria-hidden="true" />
          {meetup.goingFamilies} of {meetup.maxFamilies} families going · {childrenLabel(meetup.goingChildren)}
          {meetup.waitlistCount > 0 && ` · ${meetup.waitlistCount} on the waitlist`}
        </p>
        {others.length > 0 && (
          <p className="text-[11px] text-[var(--text-muted)]">
            {others
              .slice(0, 12)
              .map((a) => a.name)
              .join(', ')}
            {others.length > 12 ? ` and ${others.length - 12} more` : ''}
          </p>
        )}
        <p className="text-[11px] text-[var(--text-muted)]">Organised by {meetup.organiser.isMe ? 'you' : meetup.organiser.name}</p>
      </div>

      {/* RSVP */}
      {!cancelled && !ended && (
        <div className="pt-1 space-y-2">
          {status === 'going' && (
            <p className="text-sm font-semibold text-emerald-700">You’re going with {childrenLabel(meetup.myRsvp!.childrenCount)}.</p>
          )}
          {status === 'waitlist' && (
            <p className="text-sm font-semibold text-amber-700">
              You’re {meetup.myRsvp?.waitlistPosition ? `#${meetup.myRsvp.waitlistPosition} ` : ''}on the waitlist. We’ll
              move you up if a place frees up.
            </p>
          )}
          {status === 'not_going' && <p className="text-xs text-[var(--text-muted)]">You said you can’t go.</p>}

          {meetup.rsvpBlockedReason ? (
            <p className="text-xs text-[var(--text-muted)]">
              {RSVP_BLOCKED_TEXT[meetup.rsvpBlockedReason] ?? 'RSVP is not available.'}{' '}
              {meetup.rsvpBlockedReason === 'verify_id' && onOpenAccount && (
                <button type="button" onClick={onOpenAccount} className="font-semibold text-[var(--accent-teal)] underline">
                  Verify ID
                </button>
              )}
            </p>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label htmlFor={childrenId} className="text-xs font-semibold text-[var(--text-main)]">
                Children coming
                <select
                  id={childrenId}
                  value={children}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setChildren(n);
                    if (attending) void rsvp('going', n); // update the count straight away
                  }}
                  disabled={busy}
                  className="gs-input block mt-1 h-9 rounded-lg px-2 text-sm font-normal"
                >
                  {CHILD_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? 'None (just me)' : childrenLabel(n)}
                    </option>
                  ))}
                </select>
              </label>
              {!attending && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void rsvp('going')}
                  className="gs-btn-primary h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {full ? 'Join the waitlist' : 'I’m going'}
                </button>
              )}
              {attending && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void rsvp('not_going')}
                  className="gs-btn-outline h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {status === 'waitlist' ? 'Leave the waitlist' : 'I can’t go anymore'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {ended && !cancelled && <p className="text-xs text-[var(--text-muted)]">This meetup has ended.</p>}

      {/* Manage / report */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {meetup.canManage && !cancelled && !ended && !confirmCancel && (
          <>
            <button type="button" onClick={() => onEdit(meetup)} className="gs-btn-outline h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1">
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="h-8 px-3 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 inline-flex items-center gap-1"
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Cancel meetup
            </button>
          </>
        )}
        {!meetup.organiser.isMe && !meetup.canManage && (
          <button
            type="button"
            disabled={meetup.reportedByMe}
            onClick={() => onReport({ targetType: 'meetup', targetId: meetup.id, label: 'this meetup' })}
            className="text-xs text-[var(--text-muted)] hover:text-rose-700 inline-flex items-center gap-1 disabled:opacity-60"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" /> {meetup.reportedByMe ? 'Reported' : 'Report meetup'}
          </button>
        )}
      </div>
      {confirmCancel && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2">
          <p className="text-xs text-rose-900">Cancel this meetup for everyone? Families who RSVP’d will see it’s cancelled.</p>
          <input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            maxLength={300}
            placeholder="Reason (optional), e.g. heavy rain forecast"
            aria-label="Reason for cancelling"
            className="gs-input w-full h-9 rounded-lg px-3 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void doCancel()}
              className="h-8 px-3 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 inline-flex items-center gap-1 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />} Yes, cancel it
            </button>
            <button type="button" onClick={() => setConfirmCancel(false)} className="gs-btn-outline h-8 px-3 rounded-lg text-xs font-semibold">
              Keep meetup
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
          {error}
        </p>
      )}
    </li>
  );
};

// ---------------------------------------------------------------------------------------------
// Meetups list
// ---------------------------------------------------------------------------------------------

interface CircleMeetupsProps {
  circleId: string;
  onOpenAccount?: () => void;
}

/** Circle › Meetups: upcoming (and past) meetups; hosts organise, members RSVP with children count. */
export const CircleMeetups: React.FC<CircleMeetupsProps> = ({ circleId, onOpenAccount }) => {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [list, setList] = useState<MeetupList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<{ existing?: Meetup } | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchCircleMeetups(circleId, scope);
    setLoading(false);
    if (res.error || !res.data) return setError(res.error || 'Could not load meetups.');
    setError('');
    setList(res.data);
  }, [circleId, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  const replace = (m: Meetup) =>
    setList((l) => {
      if (!l) return l;
      const exists = l.meetups.some((x) => x.id === m.id);
      const meetups = exists ? l.meetups.map((x) => (x.id === m.id ? m : x)) : [...l.meetups, m];
      return { ...l, meetups: meetups.sort((a, b) => a.startsAt.localeCompare(b.startsAt) * (scope === 'past' ? -1 : 1)) };
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="tablist" aria-label="Meetups">
          {(['upcoming', 'past'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={scope === s}
              onClick={() => setScope(s)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold border ${
                scope === s ? 'bg-[var(--accent-teal)] text-white border-transparent' : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
              }`}
            >
              {s === 'upcoming' ? 'Upcoming' : 'Past'}
            </button>
          ))}
        </div>
        {list?.canCreate && (
          <button
            type="button"
            onClick={() => setForm({})}
            className="gs-btn-primary min-h-[38px] px-3.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" /> Organise a meetup
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="text-sm rounded-xl px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 flex justify-between gap-2">
          {notice}
          <button type="button" aria-label="Dismiss" onClick={() => setNotice('')}>
            <X className="w-4 h-4" />
          </button>
        </p>
      )}

      {loading && !list ? (
        <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading meetups…
        </p>
      ) : error ? (
        <p role="alert" className="gs-card rounded-2xl p-6 text-sm text-rose-800 bg-rose-50 border border-rose-200">
          {error}
        </p>
      ) : list && list.meetups.length === 0 ? (
        <div className="gs-card rounded-2xl p-6 text-sm text-[var(--text-muted)] space-y-1">
          <p className="font-display font-bold text-lg text-[var(--text-main)] inline-flex items-center gap-2">
            <Clock className="w-5 h-5 text-[var(--accent-teal)]" aria-hidden="true" />
            {scope === 'upcoming' ? 'No meetups planned yet' : 'No past meetups'}
          </p>
          {scope === 'upcoming' && (
            <p>{list.canCreate ? 'Organise the first one for your circle.' : 'Your circle host will organise meetups here. Suggest one in the feed!'}</p>
          )}
        </div>
      ) : (
        <ul className="space-y-3" aria-label={scope === 'upcoming' ? 'Upcoming meetups' : 'Past meetups'}>
          {list?.meetups.map((m) => (
            <MeetupCard key={m.id} meetup={m} onChanged={replace} onEdit={(x) => setForm({ existing: x })} onReport={setReportTarget} onOpenAccount={onOpenAccount} />
          ))}
        </ul>
      )}

      {form && (
        <MeetupFormDialog
          circleId={circleId}
          existing={form.existing}
          onClose={() => setForm(null)}
          onSaved={(m) => {
            setForm(null);
            if (scope === 'upcoming') replace(m);
            setNotice(form.existing ? 'Meetup updated. Families who RSVP’d will see the changes.' : 'Meetup created. Members can now RSVP.');
          }}
        />
      )}
      {reportTarget && (
        <CircleFeedReportDialog
          circleId={circleId}
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onReported={() => {
            const id = reportTarget.targetId;
            setReportTarget(null);
            setNotice('Thank you. Our team will review your report.');
            setList((l) => (l ? { ...l, meetups: l.meetups.map((m) => (m.id === id ? { ...m, reportedByMe: true } : m)) } : l));
          }}
        />
      )}
    </div>
  );
};
