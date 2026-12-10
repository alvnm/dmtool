'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { drivePdfStreamUrl } from '@/lib/books';

// El worker se sirve desde el propio origen (lo copia predev/prebuild desde
// pdfjs-dist): la CSP no permite workers externos y Next no puede minificarlo.
// La versión en la query evita que el service worker sirva un worker viejo.
pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.js?v=${pdfjs.version}`;

interface DrivePdfReaderProps {
  fileId: string;
  title: string;
}

/**
 * Visor PDF propio para los libros del Drive.
 * Drive no previsualiza los archivos grandes, así que el PDF llega por
 * `/api/books/drive` y se dibuja en un canvas con PDF.js.
 */
export const DrivePdfReader: React.FC<DrivePdfReaderProps> = ({ fileId, title }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const documentRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('Cargando libro…');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setMessage('Cargando libro…');
    setPage(1);
    setNumPages(0);

    const loadingTask = pdfjs.getDocument({ url: drivePdfStreamUrl(fileId) });
    loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      if (!cancelled && total > 0) {
        setMessage(`Cargando libro… ${Math.round((loaded / total) * 100)} %`);
      }
    };

    loadingTask.promise
      .then(document => {
        if (cancelled) {
          void document.destroy();
          return;
        }
        documentRef.current = document;
        setNumPages(document.numPages);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? `No se pudo abrir el PDF: ${err.message}` : 'No se pudo abrir el PDF.');
      });

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      documentRef.current = null;
      void loadingTask.destroy();
    };
  }, [fileId]);

  const renderPage = useCallback(async () => {
    const document = documentRef.current;
    const canvas = canvasRef.current;
    if (!document || !canvas) return;

    renderTaskRef.current?.cancel();
    renderTaskRef.current = null;

    try {
      const pdfPage = await document.getPage(page);
      const containerWidth = canvas.parentElement?.clientWidth ?? 900;
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(2, Math.max(0.2, containerWidth / base.width));
      const viewport = pdfPage.getViewport({ scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const context = canvas.getContext('2d');
      if (!context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);

      const task = pdfPage.render({
        canvasContext: context,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      // Cancelar un render (cambio rápido de página) no es un error real.
      if (err instanceof Error && err.name === 'RenderingCancelledException') return;
      if (status === 'ready') {
        setStatus('error');
        setMessage('No se pudo dibujar la página del PDF.');
      }
    }
  }, [page, status]);

  useEffect(() => {
    if (status !== 'ready') return;
    void renderPage();
  }, [renderPage, status]);

  useEffect(() => {
    if (status !== 'ready') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void renderPage(), 150);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [renderPage, status]);

  const goToPage = (next: number) => {
    if (next < 1 || next > numPages) return;
    setPage(next);
  };

  return (
    <div className="flex flex-col bg-dungeon-950">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dungeon-800 px-3 py-2 text-xs text-slate-300">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={status !== 'ready' || page <= 1}
            className="btn btn-secondary flex min-h-10 min-w-10 items-center justify-center disabled:opacity-40"
            aria-label="Página anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 tabular-nums" aria-live="polite">
            {status === 'ready' ? `Página ${page} de ${numPages}` : message}
          </span>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={status !== 'ready' || page >= numPages}
            className="btn btn-secondary flex min-h-10 min-w-10 items-center justify-center disabled:opacity-40"
            aria-label="Página siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <p className="min-w-0 flex-1 truncate text-right text-slate-500">{title}</p>
      </div>

      <div className="relative flex min-h-[70vh] justify-center overflow-auto bg-slate-800 p-2 sm:p-4">
        {status !== 'ready' && (
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            {status === 'loading' ? (
              <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
            ) : (
              <p className="text-sm text-red-300">{message}</p>
            )}
            {status === 'loading' && <p className="text-xs text-slate-400">{message}</p>}
          </div>
        )}
        <canvas
          ref={canvasRef}
          aria-label={`Página ${page} de ${title}`}
          className={`h-auto max-w-full bg-white shadow-lg ${status === 'ready' ? '' : 'invisible'}`}
        />
      </div>
    </div>
  );
};
