import { api } from './client.ts';

/**
 * Lesson explainer videos (Bunny Stream). Signed-in parents only.
 * Backend: gharshala-backend/src/modules/lessonVideos (GET /api/v1/lesson-videos).
 */
export type LessonVideoStage = 'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'SECONDARY_10';

export interface LessonVideo {
  id: string;
  subjectCode: string;
  lessonNumber: number;
  /** Spoken language, e.g. 'en' (English) or 'hi' (Hindi). */
  language: string;
  audience: 'kid' | 'parent';
  title: string;
  durationSeconds: number | null;
}

export interface LessonVideoPlayback {
  id: string;
  title: string;
  /** Bunny player link; signed and short-lived when token authentication is on. */
  embedUrl: string;
  expiresAt: string | null;
}

export const LESSON_VIDEO_LANGUAGE_LABELS: Record<string, string> = { hi: 'Hindi', en: 'English', mr: 'Marathi' };

/** Published videos for a NIOS level. Returns [] if the request fails so the Courses tab still works. */
export async function fetchLessonVideos(stageCode: LessonVideoStage, language = 'en'): Promise<LessonVideo[]> {
  try {
    const res = await api.get<{ videos: LessonVideo[] }>(
      `/lesson-videos?stageCode=${encodeURIComponent(stageCode)}&language=${encodeURIComponent(language)}`,
      { auth: 'parent' }
    );
    return res.videos ?? [];
  } catch {
    return [];
  }
}

export async function fetchLessonVideoPlayback(videoId: string): Promise<LessonVideoPlayback> {
  return api.get<LessonVideoPlayback>(`/lesson-videos/${encodeURIComponent(videoId)}/play`, { auth: 'parent' });
}

/** "6 min" for 396 seconds; "" when unknown. */
export function formatLessonVideoDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return '';
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}
