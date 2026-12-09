import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Captions,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { appConfig } from '../config/env.ts';

export interface GharShalaExplainerPlayerHandle {
  /** Scrolls are handled by the caller; this starts playback (`0` = from the beginning). */
  startPlayback: (chapterIndex?: number) => void;
}

interface GharShalaExplainerPlayerProps {
  onStartQuiz?: () => void;
}

const { src: VIDEO_SRC, captionsSrc: CAPTIONS_SRC, posterSrc: POSTER_SRC } = appConfig.landingVideo;

const formatTimecode = (sec: number): string => {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

/**
 * Landing-page walkthrough video (GharShala demo with English voiceover), streamed from the
 * public Supabase Storage bucket `site-media`, with GharShala-styled custom controls and
 * styled English captions rendered from the WebVTT track.
 */
export const GharShalaExplainerPlayer = React.forwardRef<
  GharShalaExplainerPlayerHandle,
  GharShalaExplainerPlayerProps
>(({ onStartQuiz }, ref) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [activeCaption, setActiveCaption] = useState('');
  const [loadError, setLoadError] = useState<string | null>(
    VIDEO_SRC ? null : 'The walkthrough video isn’t available right now.'
  );

  const hasEnded = duration > 0 && currentTime >= duration - 0.25;

  // Read the English caption track ourselves (track mode "hidden") so captions use GharShala styling.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const track = video.textTracks[0];
    if (!track) return;
    track.mode = 'hidden';
    const onCueChange = () => {
      const cues = track.activeCues;
      const text = cues && cues.length > 0 ? Array.from(cues).map((c) => (c as VTTCue).text).join('\n') : '';
      setActiveCaption(text);
    };
    track.addEventListener('cuechange', onCueChange);
    return () => track.removeEventListener('cuechange', onCueChange);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = !voiceEnabled;
  }, [voiceEnabled]);

  const play = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !VIDEO_SRC) return;
    setHasStarted(true);
    try {
      await video.play();
    } catch {
      setLoadError('Playback was blocked or the video could not be loaded. Please try again.');
    }
  }, []);

  const startPlayback = useCallback(
    (chapterIndex?: number) => {
      const video = videoRef.current;
      if (!video) return;
      if (chapterIndex === 0 || video.ended) video.currentTime = 0;
      void play();
    },
    [play]
  );

  useImperativeHandle(ref, () => ({ startPlayback }), [startPlayback]);

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      void play();
    } else {
      video.pause();
    }
  };

  const handleRestart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    void play();
  };

  const handleScrub = (newSec: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(newSec, 0), duration || 0);
    setCurrentTime(video.currentTime);
    setHasStarted(true);
  };

  const handleToggleVoice = () => setVoiceEnabled((prev) => !prev);
  const handleToggleSpeed = () => setPlaybackRate((prev) => (prev === 1 ? 1.25 : 1));

  const durationLabel = duration > 0 ? formatTimecode(duration) : '2:38';

  return (
    <section
      id="gharshala-walkthrough-video"
      className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] py-12 lg:py-16"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-2">
              <Film className="w-3.5 h-3.5 shrink-0" />
              <span>Product Walkthrough</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{durationLabel} HD · English</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] tracking-tight">
              Watch How GharShalaHub Works — From 10-Q Quiz to Weekly Timetable
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] mt-2 leading-relaxed">
              See every step of the parent journey: exploring NIOS study centres, signing up,
              completing the 10-Q Readiness Check, getting a clash-free weekly timetable, and
              managing lessons, tests, activities and tutors from your Family Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onStartQuiz && (
              <button
                type="button"
                onClick={onStartQuiz}
                className="gs-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Try 10-Q Quiz</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* Main Video Stage Card */}
        <div className="gs-card rounded-3xl overflow-hidden bg-[var(--bg-surface)]">
          {/* 16:9 HD Video Viewport */}
          <div className="relative aspect-video w-full bg-[#0D2625] select-none">
            <video
              ref={videoRef}
              src={VIDEO_SRC || undefined}
              poster={POSTER_SRC || undefined}
              crossOrigin="anonymous"
              preload="metadata"
              playsInline
              onClick={handleTogglePlay}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration);
                e.currentTarget.playbackRate = playbackRate;
                e.currentTarget.muted = !voiceEnabled;
              }}
              onError={() =>
                setLoadError('The walkthrough video could not be loaded. Please check your connection.')
              }
              className="w-full h-full block object-contain cursor-pointer"
              aria-label="GharShalaHub walkthrough video player"
            >
              {CAPTIONS_SRC && (
                <track kind="captions" src={CAPTIONS_SRC} srcLang="en" label="English" default />
              )}
            </video>

            {/* Poster Play Overlay (before user starts playback) */}
            {!hasStarted && !isPlaying && !loadError && (
              <div className="absolute inset-0 bg-[#0B1E1E]/45 flex flex-col items-center justify-center p-6 text-center">
                <button
                  type="button"
                  onClick={() => startPlayback(0)}
                  className="group flex items-center gap-3.5 px-6 py-4 rounded-2xl bg-[#0F766E] hover:bg-[#0D9488] text-white font-display font-bold text-base sm:text-lg shadow-xl transition-transform hover:scale-[1.02] cursor-pointer whitespace-nowrap"
                >
                  <span className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                  </span>
                  <span>Play {durationLabel} Walkthrough (English)</span>
                </button>
                <p className="mt-3 text-xs sm:text-sm text-slate-100 max-w-md">
                  From NIOS centres and sign-up to the 10-Q check, weekly timetable, tests,
                  activities, tutors and progress tracking.
                </p>
              </div>
            )}

            {loadError && (
              <div className="absolute inset-0 bg-[#0B1E1E]/70 flex items-center justify-center p-6 text-center">
                <p className="inline-flex items-center gap-2 text-sm text-white">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loadError}</span>
                </p>
              </div>
            )}
          </div>

          {/* English captions strip (below the frame so it never covers the video's on-screen titles) */}
          {showCaptions && hasStarted && (
            <div
              aria-live="polite"
              className="min-h-[3.25rem] sm:min-h-[4rem] px-4 py-2.5 bg-[#0D2625] flex items-center justify-center"
            >
              <p className="max-w-3xl text-white text-sm sm:text-base lg:text-lg font-medium leading-snug text-center sm:whitespace-pre-line">
                {activeCaption}
              </p>
            </div>
          )}

          {/* Player Control Bar */}
          <div className="p-4 sm:p-5 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] space-y-4">
            {/* Scrubber Timeline */}
            <div className="space-y-1.5">
              <div className="relative flex items-center">
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={Math.min(currentTime, duration || 0)}
                  disabled={!duration}
                  onChange={(e) => handleScrub(parseFloat(e.target.value))}
                  aria-label="Seek walkthrough video timeline"
                  className="w-full h-2 rounded-full accent-[var(--accent-teal)] cursor-pointer disabled:opacity-50"
                />
              </div>
              <div className="flex items-center justify-end text-xs font-mono text-[var(--text-muted)] tabular-nums">
                <span>
                  {formatTimecode(currentTime)} / {formatTimecode(duration)}
                </span>
              </div>
            </div>

            {/* Playback & Audio Controls Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={!VIDEO_SRC}
                className="gs-btn-primary min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 shrink-0" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 shrink-0" />
                    <span>{hasStarted && !hasEnded ? 'Resume' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                disabled={!VIDEO_SRC}
                className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={handleToggleVoice}
                aria-pressed={!voiceEnabled}
                className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {voiceEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                    <span>Voiceover On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span>Voiceover Muted</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowCaptions((prev) => !prev)}
                aria-pressed={showCaptions}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  showCaptions
                    ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30'
                    : 'gs-btn-outline'
                }`}
              >
                <Captions className="w-3.5 h-3.5 shrink-0" />
                <span>Captions {showCaptions ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSpeed}
                className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-mono font-semibold tabular-nums cursor-pointer whitespace-nowrap"
              >
                {playbackRate}x
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

GharShalaExplainerPlayer.displayName = 'GharShalaExplainerPlayer';
