import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Loader2, PlayCircle, X } from 'lucide-react';
import {
  fetchLessonVideoPlayback,
  formatLessonVideoDuration,
  getErrorMessage,
  LESSON_VIDEO_LANGUAGE_LABELS,
  type LessonVideo,
} from '../lib/api/index.ts';

interface LessonVideoPlayerDialogProps {
  video: LessonVideo;
  /** e.g. "Computer Skills · Lesson 01". */
  contextLabel: string;
  onClose: () => void;
}

/**
 * In-app player for a lesson explainer video. Asks the backend for a short-lived signed Bunny
 * player link (signed-in parents only) and shows the Bunny player in a 16:9 frame.
 */
export const LessonVideoPlayerDialog: React.FC<LessonVideoPlayerDialogProps> = ({ video, contextLabel, onClose }) => {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setEmbedUrl(null);
    setError(null);
    fetchLessonVideoPlayback(video.id)
      .then((p) => !cancelled && setEmbedUrl(p.embedUrl))
      .catch((err) => !cancelled && setError(getErrorMessage(err, 'This video could not be loaded. Please try again.')));
    return () => {
      cancelled = true;
    };
  }, [video.id]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);

  const language = LESSON_VIDEO_LANGUAGE_LABELS[video.language] ?? video.language;
  const duration = formatLessonVideoDuration(video.durationSeconds);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-4xl bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-semibold text-[var(--accent-teal)] truncate">{contextLabel}</p>
            <h2 id={titleId} className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] inline-flex items-center gap-2">
              <PlayCircle className="w-4 h-4 shrink-0 text-[var(--accent-teal)]" aria-hidden="true" />
              <span className="truncate">{video.title}</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {language} explainer{duration ? ` · ${duration}` : ''}
              {video.audience === 'parent' ? ' · for parents' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative w-full aspect-video bg-[#0D2625]">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={`${video.title} (${language} video)`}
              className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              // Bunny checks the page's domain against the library's allowed domains, so send the origin.
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : error ? (
            <div role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center">
              <p className="inline-flex items-center gap-2 text-sm text-white">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </p>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-200">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading video…
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
