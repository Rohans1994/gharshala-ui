import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface AdminDocPreviewPayload {
  fileName: string;
  mimeType: string;
  blobUrl: string;
  arrayBuffer: ArrayBuffer;
}

interface AdminDocumentPreviewModalProps {
  doc: AdminDocPreviewPayload;
  onClose: () => void;
}

export const AdminDocumentPreviewModal: React.FC<AdminDocumentPreviewModalProps> = ({
  doc,
  onClose,
}) => {
  const isPdf =
    doc.mimeType.toLowerCase() === 'application/pdf' ||
    doc.fileName.toLowerCase().endsWith('.pdf');
  const isImage = doc.mimeType.toLowerCase().startsWith('image/');

  const [zoom, setZoom] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [pdfLoading, setPdfLoading] = useState(isPdf);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Load PDF document from local in-memory ArrayBuffer (zero iframes, zero cross-origin blocks)
  useEffect(() => {
    if (!isPdf) return;
    let cancelled = false;
    setPdfLoading(true);
    setPdfError(null);
    setPageNumber(1);
    setNumPages(0);

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(doc.arrayBuffer.slice(0)),
    });

    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setPdfLoading(false);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setPdfError(
          err?.message ||
            'Could not render this PDF in the preview canvas. Use Download File to inspect it.'
        );
        setPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
      void loadingTask.destroy();
    };
  }, [doc.arrayBuffer, isPdf]);

  // Render active PDF page onto HiDPI canvas whenever pageNumber or zoom changes
  useEffect(() => {
    if (!isPdf || pdfLoading || pdfError || numPages === 0) return;
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdf
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        // Fit comfortably inside the modal width (~760px) at 100% zoom
        const fitScale = Math.min(1.6, Math.max(0.75, 760 / baseViewport.width));
        const cssScale = fitScale * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: cssScale * dpr });
        const cssWidth = Math.round(viewport.width / dpr);
        const cssHeight = Math.round(viewport.height / dpr);

        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        return renderTask.promise;
      })
      .catch((err: any) => {
        if (cancelled || err?.name === 'RenderingCancelledException') return;
        setPdfError(err?.message || 'Unable to render this PDF page.');
      });

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancellation error
        }
      }
    };
  }, [isPdf, pdfLoading, pdfError, numPages, pageNumber, zoom]);

  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))));
  const handleZoomIn = () => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))));
  const handleZoomReset = () => setZoom(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${doc.fileName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col overflow-hidden">
        {/* Header & Controls */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--text-main)] truncate">
              {doc.fileName}
            </p>
            <p className="text-[11px] font-mono text-[var(--text-muted)]">
              Authenticated server preview · {doc.mimeType}
              {isPdf && numPages > 0 ? ` · Page ${pageNumber} of ${numPages}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(isPdf || isImage) && (
              <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="min-h-[34px] px-2 text-[var(--text-main)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleZoomReset}
                  title="Reset zoom"
                  className="min-h-[34px] px-2 text-[11px] font-mono font-semibold text-[var(--text-main)] border-x border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] cursor-pointer tabular-nums"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="min-h-[34px] px-2 text-[var(--text-main)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {isPdf && numPages > 1 && (
              <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  disabled={pageNumber <= 1}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="min-h-[34px] px-2 text-[var(--text-main)] hover:bg-[var(--bg-surface)] cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11px] font-mono text-[var(--text-main)] tabular-nums">
                  {pageNumber}/{numPages}
                </span>
                <button
                  type="button"
                  disabled={pageNumber >= numPages}
                  onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                  aria-label="Next page"
                  className="min-h-[34px] px-2 text-[var(--text-main)] hover:bg-[var(--bg-surface)] cursor-pointer disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <a
              href={doc.blobUrl}
              download={doc.fileName}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-surface)] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Document Viewport (Zero cross-origin iframes) */}
        <div className="flex-1 bg-[var(--bg-canvas)] p-4 overflow-auto flex items-start justify-center min-h-[420px]">
          {isImage ? (
            <img
              src={doc.blobUrl}
              alt={doc.fileName}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
              }}
              className="max-w-full max-h-[72vh] object-contain rounded-lg border border-[var(--border-subtle)] bg-white transition-transform duration-150"
            />
          ) : isPdf ? (
            pdfLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-20 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-teal)]" />
                <span>Rendering PDF preview...</span>
              </div>
            ) : pdfError ? (
              <div className="max-w-md text-center space-y-3 py-16">
                <FileText className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  Unable to render PDF inline
                </p>
                <p className="text-xs text-[var(--text-muted)]">{pdfError}</p>
                <a
                  href={doc.blobUrl}
                  download={doc.fileName}
                  className="gs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF to View</span>
                </a>
              </div>
            ) : (
              <div className="inline-block shadow-sm rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-white">
                <canvas ref={canvasRef} className="block" />
              </div>
            )
          ) : (
            <div className="max-w-md text-center space-y-3 py-16">
              <FileText className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
              <p className="text-sm font-semibold text-[var(--text-main)]">
                Preview not available for {doc.mimeType}
              </p>
              <a
                href={doc.blobUrl}
                download={doc.fileName}
                className="gs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
