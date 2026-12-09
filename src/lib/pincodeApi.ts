/**
 * Indian PIN Code -> Neighbourhoods, City & State Lookup
 *
 * Calls the backend proxy `GET /content/pincodes/:pincode`, which queries India Post
 * (`api.postalpincode.in`), merges curated Mumbai/MMR localities, caches results and falls
 * back to the curated directory when India Post is unreachable.
 * Enables grouping kids by `pincode` + `neighbourhood` for local workshops and learning pods.
 */
import { api, getErrorMessage } from './api/client.ts';

export interface PincodeLookupResult {
  pincode: string;
  city: string;
  district: string;
  state: string;
  neighbourhoods: string[];
  source: 'india_post_api' | 'mumbai_curated_cache';
}

/** Fetches neighbourhood / locality names, city, and state for a 6-digit Indian PIN code. */
export async function lookupIndianPincode(
  rawPincode: string
): Promise<{ data?: PincodeLookupResult; error?: string }> {
  const cleanPin = rawPincode.replace(/\D/g, '').trim();
  if (!/^\d{6}$/.test(cleanPin)) {
    return { error: 'Please enter a valid 6-digit Indian PIN code.' };
  }

  try {
    const data = await api.get<PincodeLookupResult>(`/content/pincodes/${cleanPin}`, {
      timeoutMs: 10_000,
    });
    return { data };
  } catch (err) {
    return {
      error: getErrorMessage(
        err,
        `Could not find locality details for PIN code ${cleanPin}. Please verify the 6-digit PIN code.`
      ),
    };
  }
}
