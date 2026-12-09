/**
 * UI runtime configuration. Only `VITE_*` variables are exposed to the browser bundle,
 * so NEVER put secrets here — the UI only needs to know where the backend lives.
 */
const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const rawSiteMediaBaseUrl = (import.meta.env.VITE_SITE_MEDIA_BASE_URL as string | undefined)?.trim();
const siteMediaBaseUrl = (rawSiteMediaBaseUrl || '').replace(/\/+$/, '');

export const appConfig = {
  /** Base URL of gharshala-backend API v1. Defaults to same-origin `/api/v1` (Vite dev proxy). */
  apiBaseUrl: (rawBaseUrl || '/api/v1').replace(/\/+$/, ''),
  /** Request timeout for API calls (ms). */
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 30_000,
  /**
   * Landing-page walkthrough video, served from the public Supabase Storage bucket `site-media`
   * (uploaded with `npm run upload:landing-video` in gharshala-backend). Empty when not configured.
   */
  landingVideo: {
    src: siteMediaBaseUrl ? `${siteMediaBaseUrl}/landing/gharshala-demo-1080p.mp4` : '',
    captionsSrc: siteMediaBaseUrl ? `${siteMediaBaseUrl}/landing/gharshala-demo.en.vtt` : '',
    posterSrc: siteMediaBaseUrl ? `${siteMediaBaseUrl}/landing/gharshala-demo-poster.jpg` : '',
  },
} as const;
