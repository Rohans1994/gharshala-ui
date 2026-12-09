import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  Flag,
  History,
  MessagesSquare,
  UserCheck,
  Loader2,
  MapPin,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CIRCLE_STAGE_LABELS,
  createSuggestedCircles,
  fetchAdminCircles,
  fetchCommunityReports,
  previewCircleSuggestions,
  updateAdminCircle,
  type AdminCircle,
  type AdminSession,
  type CirclePlanPreview,
  type CircleStage,
  type CircleStatus,
} from '../lib/api/index.ts';
import { AdminCircleMembersPanel } from './AdminCircleMembersPanel';
import { AdminCircleMeetupsPanel, AdminCirclePostsPanel, AdminHostActivityPanel } from './AdminCircleContentPanels';
import { AdminCommunityReports } from './AdminCommunityReports';

interface AdminCirclesSectionProps {
  session: AdminSession;
}

const STATUS_STYLE: Record<CircleStatus, { label: string; className: string }> = {
  proposed: { label: 'Proposed', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  active: { label: 'Active', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  paused: { label: 'Paused', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  archived: { label: 'Archived', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

type Filter = 'all' | CircleStatus;

const formatDate = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/**
 * Admin console: neighbourhood circles. Suggest new circles from where families are (preview first,
 * then save as 'proposed'), review them with live family counts, rename, change the radius and
 * activate / pause / archive. Only active circles are shown to parents. Each circle's members panel
 * handles join requests (approve / decline), host roles and removals; joining needs a verified ID.
 */
export const AdminCirclesSection: React.FC<AdminCirclesSectionProps> = ({ session }) => {
  const [circles, setCircles] = useState<AdminCircle[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [radiusKm, setRadiusKm] = useState('10');
  const [minFamilies, setMinFamilies] = useState('3');
  const [preview, setPreview] = useState<CirclePlanPreview | null>(null);
  const [planning, setPlanning] = useState<'preview' | 'create' | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [openPanel, setOpenPanel] = useState<{ circleId: string; panel: 'members' | 'posts' | 'meetups' | 'activity' } | null>(null);
  const [view, setView] = useState<'circles' | 'reports'>('circles');
  const [openReports, setOpenReports] = useState<number | null>(null);
  const [draft, setDraft] = useState({ name: '', description: '', radiusKm: '10', joinPolicy: 'open_nearby' });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchAdminCircles(session);
    setLoading(false);
    if (res.error) setBanner({ type: 'error', text: res.error });
    else setCircles(res.circles ?? []);
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  // Open report count for the Reports tab badge.
  useEffect(() => {
    let active = true;
    fetchCommunityReports(session, 'open').then((res) => {
      if (active && res.data) setOpenReports(res.data.length);
    });
    return () => {
      active = false;
    };
  }, [session]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: circles.length, proposed: 0, active: 0, paused: 0, archived: 0 };
    for (const circle of circles) c[circle.status]++;
    return c;
  }, [circles]);
  const visible = filter === 'all' ? circles : circles.filter((c) => c.status === filter);

  const planOptions = () => ({
    radiusKm: Math.min(50, Math.max(1, Number(radiusKm) || 10)),
    minFamilies: Math.min(500, Math.max(1, Math.round(Number(minFamilies) || 3))),
  });

  const handlePreview = async () => {
    setBanner(null);
    setPlanning('preview');
    const res = await previewCircleSuggestions(session, planOptions());
    setPlanning(null);
    if (res.error) setBanner({ type: 'error', text: res.error });
    else setPreview(res.plan ?? null);
  };

  const handleCreate = async () => {
    setBanner(null);
    setPlanning('create');
    const res = await createSuggestedCircles(session, planOptions());
    setPlanning(null);
    if (res.error) {
      setBanner({ type: 'error', text: res.error });
      return;
    }
    const created = res.plan?.created ?? [];
    setPreview(null);
    setBanner({
      type: 'success',
      text: created.length
        ? `Created ${created.length} proposed circle${created.length === 1 ? '' : 's'}: ${created.map((c) => c.name).join(', ')}. Review and activate them below.`
        : 'No new circles to create right now.',
    });
    setFilter('proposed');
    await load();
  };

  const applyUpdate = async (circle: AdminCircle, patch: Parameters<typeof updateAdminCircle>[2], message: string) => {
    setBanner(null);
    setBusyId(circle.id);
    const res = await updateAdminCircle(session, circle.id, patch);
    setBusyId(null);
    if (res.error || !res.circle) {
      setBanner({ type: 'error', text: res.error || 'Could not update the circle.' });
      return false;
    }
    setCircles((prev) => prev.map((c) => (c.id === circle.id ? res.circle! : c)));
    setBanner({ type: 'success', text: message });
    return true;
  };

  const startEdit = (circle: AdminCircle) => {
    setEditingId(circle.id);
    setDraft({
      name: circle.name,
      description: circle.description ?? '',
      radiusKm: String(circle.radiusKm),
      joinPolicy: circle.joinPolicy,
    });
  };

  const saveEdit = async (circle: AdminCircle) => {
    const radius = Math.min(50, Math.max(1, Number(draft.radiusKm) || circle.radiusKm));
    const ok = await applyUpdate(
      circle,
      {
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        radiusKm: radius,
        joinPolicy: draft.joinPolicy as AdminCircle['joinPolicy'],
      },
      `${draft.name.trim()} saved.`
    );
    if (ok) setEditingId(null);
  };

  const stageChips = (counts: Record<CircleStage, number>) =>
    (Object.keys(CIRCLE_STAGE_LABELS) as CircleStage[])
      .filter((s) => counts[s] > 0)
      .map((s) => (
        <span
          key={s}
          className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-main)]"
        >
          {CIRCLE_STAGE_LABELS[s]}: {counts[s]}
        </span>
      ));

  const viewTabs = (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Neighbourhood circles">
      <button
        type="button"
        role="tab"
        aria-selected={view === 'circles'}
        onClick={() => setView('circles')}
        className={`h-9 px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 ${
          view === 'circles' ? 'bg-[var(--text-main)] text-white border-transparent' : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
        }`}
      >
        <Users className="w-4 h-4" /> Circles
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'reports'}
        onClick={() => setView('reports')}
        className={`h-9 px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 ${
          view === 'reports' ? 'bg-[var(--text-main)] text-white border-transparent' : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
        }`}
      >
        <Flag className="w-4 h-4" /> Reports
        {openReports !== null && openReports > 0 && (
          <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white font-mono text-[10px]">{openReports}</span>
        )}
      </button>
    </div>
  );

  if (view === 'reports') {
    return (
      <div className="space-y-5">
        {viewTabs}
        <AdminCommunityReports session={session} onOpenCount={setOpenReports} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {viewTabs}
      {banner && (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* ---- Suggest new circles ------------------------------------------------------------ */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--accent-teal)]" />
            Suggest new circles
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
            Groups registered parents and waitlist families (by PIN code) into circles of the chosen radius. Areas already
            inside a proposed or active circle are skipped. New circles are saved as <strong>Proposed</strong>; parents only
            see a circle once you activate it.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-[var(--text-main)]">
            Radius (km)
            <input
              type="number"
              min={1}
              max={50}
              step={0.5}
              value={radiusKm}
              onChange={(e) => {
                setRadiusKm(e.target.value);
                setPreview(null);
              }}
              className="gs-input block mt-1 w-28 h-10 rounded-xl px-3 text-sm font-mono"
            />
          </label>
          <label className="text-xs font-semibold text-[var(--text-main)]">
            Minimum families
            <input
              type="number"
              min={1}
              max={500}
              value={minFamilies}
              onChange={(e) => {
                setMinFamilies(e.target.value);
                setPreview(null);
              }}
              className="gs-input block mt-1 w-32 h-10 rounded-xl px-3 text-sm font-mono"
            />
          </label>
          <button
            type="button"
            onClick={() => void handlePreview()}
            disabled={planning !== null}
            className="gs-btn-outline h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {planning === 'preview' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Preview suggestions
          </button>
          {preview && preview.circles.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={planning !== null}
              className="gs-btn-primary h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {planning === 'create' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Create {preview.circles.length} proposed circle{preview.circles.length === 1 ? '' : 's'}
            </button>
          )}
        </div>

        {preview && (
          <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-3 text-xs">
            <p className="text-[var(--text-muted)]">
              {preview.totalFamilies} families with a PIN code · {preview.alreadyCovered.length} PIN codes already in a circle
            </p>
            {preview.circles.length === 0 ? (
              <p className="font-semibold text-[var(--text-main)]">No new circles to suggest with these settings.</p>
            ) : (
              <ul className="space-y-2">
                {preview.circles.map((c) => (
                  <li key={c.slug} className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3">
                    <p className="font-bold text-[var(--text-main)]">
                      {c.name} <span className="font-mono font-normal text-[var(--text-muted)]">· centre {c.centerPincode} · {c.families} families</span>
                    </p>
                    <p className="font-mono text-[var(--text-muted)] mt-1">
                      {c.demandPincodes.map((p) => `${p.pincode} (${p.families}, ${p.distanceKm} km)`).join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {preview.waiting.length > 0 && (
              <p className="text-[var(--text-muted)]">
                <strong className="text-[var(--text-main)]">Waiting for more families nearby:</strong>{' '}
                {preview.waiting.map((w) => `${w.pincode} (${w.families})`).join(', ')}
              </p>
            )}
            {preview.missingCoordinates.length > 0 && (
              <p className="text-amber-800">
                PIN codes without coordinates (check the PIN directory import): {preview.missingCoordinates.join(', ')}
              </p>
            )}
          </div>
        )}
      </section>

      {/* ---- Circles -------------------------------------------------------------------------- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter circles by status">
            {(['all', 'proposed', 'active', 'paused', 'archived'] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border ${
                  filter === f
                    ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-main)]'
                }`}
              >
                {f === 'all' ? 'All' : STATUS_STYLE[f].label} ({counts[f]})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {loading && circles.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading circles…
          </p>
        ) : visible.length === 0 ? (
          <p className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-muted)]">
            {circles.length === 0 ? 'No circles yet. Use “Suggest new circles” above.' : 'No circles with this status.'}
          </p>
        ) : (
          <ul className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {visible.map((circle) => {
              const editing = editingId === circle.id;
              const busy = busyId === circle.id;
              return (
                <li key={circle.id} className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {editing ? (
                        <input
                          value={draft.name}
                          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                          aria-label="Circle name"
                          className="gs-input w-full h-10 rounded-xl px-3 text-sm font-semibold"
                        />
                      ) : (
                        <h3 className="font-display text-lg font-bold text-[var(--text-main)]">{circle.name}</h3>
                      )}
                      <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5 inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                        Centre {circle.centerPincode}
                        {circle.district ? ` · ${circle.district}` : ''} · {circle.radiusKm} km radius ·{' '}
                        {circle.joinPolicy === 'request' ? 'Join on request' : 'Open to nearby families'}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md border ${STATUS_STYLE[circle.status].className}`}>
                      {STATUS_STYLE[circle.status].label}
                    </span>
                  </div>

                  {editing ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <textarea
                        value={draft.description}
                        onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                        placeholder="Short description shown to parents (optional)"
                        aria-label="Circle description"
                        rows={2}
                        className="gs-input sm:col-span-3 rounded-xl px-3 py-2 text-sm"
                      />
                      <label className="text-xs font-semibold text-[var(--text-main)]">
                        Radius (km)
                        <input
                          type="number"
                          min={1}
                          max={50}
                          step={0.5}
                          value={draft.radiusKm}
                          onChange={(e) => setDraft((d) => ({ ...d, radiusKm: e.target.value }))}
                          className="gs-input block mt-1 w-full h-9 rounded-lg px-2 text-sm font-mono"
                        />
                      </label>
                      <label className="text-xs font-semibold text-[var(--text-main)] sm:col-span-2">
                        Who can join
                        <select
                          value={draft.joinPolicy}
                          onChange={(e) => setDraft((d) => ({ ...d, joinPolicy: e.target.value }))}
                          className="gs-input block mt-1 w-full h-9 rounded-lg px-2 text-sm"
                        >
                          <option value="open_nearby">Families inside the radius (open)</option>
                          <option value="request">On request (admin approves)</option>
                        </select>
                      </label>
                    </div>
                  ) : (
                    circle.description && <p className="text-sm text-[var(--text-muted)]">{circle.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-main)]">
                      <Users className="w-4 h-4 text-[var(--accent-teal)]" /> {circle.families} families nearby
                    </span>
                    <span className="text-[var(--text-muted)] font-mono">({circle.familiesAtCreation} when proposed)</span>
                    {stageChips(circle.stageCounts)}
                  </div>
                  {circle.localities.length > 0 && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <strong className="text-[var(--text-main)]">Covers:</strong> {circle.localities.join(', ')}
                      {circle.coveredPincodeCount > 0 ? ` · ${circle.coveredPincodeCount} PIN codes` : ''}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    Created {formatDate(circle.createdAt)} by {circle.createdBy}
                  </p>

                  <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={`${circle.name} details`}>
                    {(
                      [
                        ['members', <UserCheck key="i" className="w-3.5 h-3.5 text-[var(--accent-teal)]" />, `${circle.memberCount} ${circle.memberCount === 1 ? 'member' : 'members'}`],
                        ['posts', <MessagesSquare key="i" className="w-3.5 h-3.5 text-[var(--accent-teal)]" />, 'Posts'],
                        ['meetups', <CalendarDays key="i" className="w-3.5 h-3.5 text-[var(--accent-teal)]" />, 'Meetups'],
                        ['activity', <History key="i" className="w-3.5 h-3.5 text-[var(--accent-teal)]" />, 'Host activity'],
                      ] as const
                    ).map(([key, icon, label]) => {
                      const selected = openPanel?.circleId === circle.id && openPanel.panel === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setOpenPanel(selected ? null : { circleId: circle.id, panel: key })}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 ${
                            selected ? 'border-[var(--accent-teal)] bg-[var(--accent-teal-soft)]' : 'border-[var(--border-subtle)] hover:bg-[var(--bg-canvas)]'
                          }`}
                        >
                          {icon}
                          {label}
                          {key === 'members' && circle.pendingRequests > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-mono text-[10px]">
                              {circle.pendingRequests} waiting
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {openPanel?.circleId === circle.id && openPanel.panel === 'members' && (
                    <AdminCircleMembersPanel session={session} circleId={circle.id} onChanged={() => void load()} />
                  )}
                  {openPanel?.circleId === circle.id && openPanel.panel === 'posts' && <AdminCirclePostsPanel session={session} circleId={circle.id} />}
                  {openPanel?.circleId === circle.id && openPanel.panel === 'meetups' && <AdminCircleMeetupsPanel session={session} circleId={circle.id} />}
                  {openPanel?.circleId === circle.id && openPanel.panel === 'activity' && <AdminHostActivityPanel session={session} circleId={circle.id} />}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {editing ? (
                      <>
                        <button
                          type="button"
                          disabled={busy || draft.name.trim().length < 3}
                          onClick={() => void saveEdit(circle)}
                          className="gs-btn-primary h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] inline-flex items-center gap-1.5"
                        >
                          <X className="w-3.5 h-3.5" /> Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {(circle.status === 'proposed' || circle.status === 'paused') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void applyUpdate(circle, { status: 'active' }, `${circle.name} is now active and visible to nearby parents.`)}
                            className="h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Play className="w-3.5 h-3.5" /> Activate
                          </button>
                        )}
                        {circle.status === 'active' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void applyUpdate(circle, { status: 'paused' }, `${circle.name} paused (hidden from parents).`)}
                            className="h-9 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Pause className="w-3.5 h-3.5" /> Pause
                          </button>
                        )}
                        {circle.status !== 'archived' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void applyUpdate(circle, { status: 'archived' }, `${circle.name} archived.`)}
                            className="h-9 px-3 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Archive className="w-3.5 h-3.5" /> Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void applyUpdate(circle, { status: 'proposed' }, `${circle.name} restored as proposed.`)}
                            className="h-9 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEdit(circle)}
                          className="h-9 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        {busy && <Loader2 className="w-4 h-4 animate-spin text-[var(--text-muted)]" />}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
