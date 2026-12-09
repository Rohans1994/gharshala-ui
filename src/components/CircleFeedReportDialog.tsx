import React, { useEffect, useId, useRef, useState } from 'react';
import { Flag, Loader2, X } from 'lucide-react';
import { REPORT_REASON_LABELS, reportInCircle, type ReportReason, type ReportTargetType } from '../lib/api/index.ts';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  /** e.g. "this post", "this comment", "Priya" */
  label: string;
}

interface CircleFeedReportDialogProps {
  circleId: string;
  target: ReportTarget;
  onClose: () => void;
  onReported: (result: { held: boolean; alreadyReported: boolean }) => void;
}

const REASON_ORDER: ReportReason[] = ['child_safety', 'harassment', 'inappropriate', 'privacy', 'scam', 'spam', 'other'];

/** Modal for reporting a post, comment or member to the GharShala team. */
export const CircleFeedReportDialog: React.FC<CircleFeedReportDialogProps> = ({ circleId, target, onClose, onReported }) => {
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('input, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) {
      setError('Please choose a reason.');
      return;
    }
    setSending(true);
    setError('');
    const res = await reportInCircle(circleId, {
      targetType: target.targetType,
      targetId: target.targetId,
      reason,
      ...(details.trim() ? { details: details.trim() } : {}),
    });
    setSending(false);
    if (res.error || !res.data) {
      setError(res.error || 'Could not send your report.');
      return;
    }
    onReported({ held: res.data.held, alreadyReported: res.data.alreadyReported });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-2xl shadow-xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="font-display text-lg font-bold text-[var(--text-main)] inline-flex items-center gap-2">
              <Flag className="w-4 h-4 text-rose-600" aria-hidden="true" /> Report {target.label}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Reports are private. The person you report is not told who reported them.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-[var(--bg-canvas)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-[var(--text-main)] mb-1">What’s wrong?</legend>
            {REASON_ORDER.map((r) => (
              <label
                key={r}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-sm cursor-pointer ${
                  reason === r ? 'border-[var(--accent-teal)] bg-[var(--accent-teal-soft)]' : 'border-[var(--border-subtle)]'
                }`}
              >
                <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                {REPORT_REASON_LABELS[r]}
              </label>
            ))}
          </fieldset>

          {reason === 'child_safety' && (
            <p className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
              We hide child-safety reports straight away while our team reviews them. If a child is in immediate danger,
              call 112 or Childline 1098.
            </p>
          )}

          <label className="block text-sm font-semibold text-[var(--text-main)]">
            Anything else we should know? <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={1000}
              rows={3}
              className="gs-input mt-1 w-full rounded-xl px-3 py-2 text-sm font-normal"
            />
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
              disabled={sending}
              className="min-h-[40px] px-4 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {sending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Send report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
