import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDocumentForUpload, UNREADABLE_DOCUMENT_MESSAGE } from './documentFile.ts';

test('readable file becomes an in-memory blob with the normalised MIME type', async () => {
  const file = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpg' });
  const result = await readDocumentForUpload(file, 'image/jpeg');
  assert.equal(result.error, undefined);
  assert.equal(result.body?.type, 'image/jpeg');
  assert.equal(result.body?.size, 7);
});

test('unreadable file (changed on disk / cloud placeholder) returns a clear message, not a network error', async () => {
  const unreadable = {
    arrayBuffer: () => Promise.reject(new DOMException('changed', 'NotReadableError')),
  } as unknown as Blob;
  const result = await readDocumentForUpload(unreadable, 'image/jpeg');
  assert.equal(result.body, undefined);
  assert.equal(result.error, UNREADABLE_DOCUMENT_MESSAGE);
});

test('empty file is rejected as unreadable', async () => {
  const result = await readDocumentForUpload(new Blob([]), 'application/pdf');
  assert.equal(result.error, UNREADABLE_DOCUMENT_MESSAGE);
});
