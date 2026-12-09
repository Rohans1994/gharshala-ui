/**
 * Prepares a picked verification document (ID proof, certificate) for upload.
 *
 * A `File` from an <input type="file"> is only a reference to the file on disk; the browser reads it
 * when the request is sent. If the file was edited, renamed, moved or re-synced (iCloud / Google Drive /
 * OneDrive placeholders) after it was picked, Chrome aborts the request with
 * `net::ERR_UPLOAD_FILE_CHANGED` / `net::ERR_FAILED` before it ever reaches the server, which surfaced
 * as a misleading "Unable to reach the GharShala server" error.
 *
 * Reading the bytes into memory first lets us (a) show an accurate message when the file is unreadable
 * and (b) upload an in-memory copy that cannot change mid-request.
 */
export const UNREADABLE_DOCUMENT_MESSAGE =
  'We could not read this file. It may have been edited, moved or renamed after you chose it, or it is ' +
  'stored only in iCloud / Google Drive. Please save it to your device, then choose it again.';

/** Fallback for engines where Blob.arrayBuffer() is missing or flaky. */
function readWithFileReader(file: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsArrayBuffer(file);
  });
}

function describe(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const e = err as { name?: string; message?: string };
    return `${e.name ?? 'Error'}: ${e.message ?? ''}`.trim();
  }
  return String(err);
}

export async function readDocumentForUpload(
  file: Blob,
  mimeType: string,
): Promise<{ body: Blob; error?: undefined } | { body?: undefined; error: string }> {
  const meta = {
    name: (file as File).name,
    size: file.size,
    type: file.type,
    lastModified: (file as File).lastModified,
  };
  let bytes: ArrayBuffer | null = null;
  const failures: string[] = [];

  if (typeof file.arrayBuffer === 'function') {
    try {
      bytes = await file.arrayBuffer();
    } catch (err) {
      failures.push(`arrayBuffer -> ${describe(err)}`);
    }
  }
  if (!bytes) {
    try {
      bytes = await readWithFileReader(file);
    } catch (err) {
      failures.push(`FileReader -> ${describe(err)}`);
    }
  }

  if (!bytes || bytes.byteLength === 0) {
    if (bytes && bytes.byteLength === 0) failures.push(`read 0 bytes (file reports size ${file.size})`);
    // Diagnostic for support: shows *why* the browser refused to read the picked file.
    console.warn('[GharShala] Could not read the chosen document', { ...meta, failures });
    return { error: UNREADABLE_DOCUMENT_MESSAGE };
  }
  return { body: new Blob([bytes], { type: mimeType }) };
}
