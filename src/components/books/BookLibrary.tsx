'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, ExternalLink, FileText, FolderOpen, Loader2, Trash2, Upload } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { DRIVE_BOOK_ROOT, driveFilePreviewUrl, driveFolderUrl, drivePdfStreamUrl, findDriveFolderPath, hasPdfSignature, isDrivePdfFile, MAX_BOOK_FILE_BYTES, validateBookFile, type DriveBookFile, type DriveFolderNode } from '@/lib/books';
import driveBookFiles from '@/data/driveBookFiles.json';
import { DrivePdfReader } from '@/components/books/DrivePdfReader';
import {
  deleteStoredBook,
  getStoredBook,
  listStoredBooks,
  saveStoredBook,
  type StoredBookSummary,
} from '@/lib/bookStorage';

interface SelectedBook {
  id: string;
  title: string;
  url: string;
  kind: 'drive-folder' | 'drive-file' | 'drive-pdf' | 'upload';
}

const DRIVE_FILES_BY_FOLDER = driveBookFiles as Record<string, DriveBookFile[]>;
const formatSize = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const BookLibrary: React.FC = () => {
  const { success, error } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [uploadedBooks, setUploadedBooks] = useState<StoredBookSummary[]>([]);
  const [selectedBook, setSelectedBook] = useState<SelectedBook | null>(null);
  const [drivePath, setDrivePath] = useState<DriveFolderNode[]>([DRIVE_BOOK_ROOT]);
  const [showDriveContents, setShowDriveContents] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const currentDriveFolder = drivePath[drivePath.length - 1] ?? DRIVE_BOOK_ROOT;
  const currentDriveFiles = DRIVE_FILES_BY_FOLDER[currentDriveFolder.id] ?? [];

  const revokeCurrentUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const refreshBooks = useCallback(async () => {
    const books = await listStoredBooks();
    setUploadedBooks(books);
  }, []);

  useEffect(() => {
    refreshBooks()
      .catch(err => error(err instanceof Error ? err.message : 'No se pudo cargar la biblioteca local.'))
      .finally(() => setLoading(false));
    return revokeCurrentUrl;
  }, [error, refreshBooks, revokeCurrentUrl]);

  const openDriveFolder = (folderId: string) => {
    const path = findDriveFolderPath(folderId);
    if (!path) return;

    revokeCurrentUrl();
    const folder = path[path.length - 1];
    setDrivePath(path);
    setShowDriveContents(false);
    setSelectedBook({ id: folder.id, title: folder.name, url: driveFolderUrl(folder.id), kind: 'drive-folder' });
  };

  const readDriveFile = (file: DriveBookFile) => {
    revokeCurrentUrl();
    setShowDriveContents(false);
    // Los PDF grandes no tienen vista previa en Drive: se leen con PDF.js.
    const pdf = isDrivePdfFile(file);
    setSelectedBook({
      id: file.id,
      title: file.name,
      url: pdf ? drivePdfStreamUrl(file.id) : driveFilePreviewUrl(file),
      kind: pdf ? 'drive-pdf' : 'drive-file',
    });
  };

  const readUploadedBook = async (book: StoredBookSummary) => {
    try {
      const blob = await getStoredBook(book.id);
      if (!blob) {
        error('No se encontró el archivo en este navegador.');
        await refreshBooks();
        return;
      }
      revokeCurrentUrl();
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setShowDriveContents(false);
      setSelectedBook({ id: book.id, title: book.name, url, kind: 'upload' });
    } catch (err) {
      error(err instanceof Error ? err.message : 'No se pudo abrir el libro.');
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const validationError = validateBookFile(file);
    if (validationError === 'invalid-type') {
      error('Solo puedes subir archivos PDF.');
      return;
    }
    if (validationError === 'empty') {
      error('El archivo está vacío.');
      return;
    }
    if (validationError === 'too-large') {
      error(`El límite por libro es ${formatSize(MAX_BOOK_FILE_BYTES)}.`);
      return;
    }

    setSaving(true);
    try {
      if (!(await hasPdfSignature(file))) {
        error('El archivo no contiene una firma PDF válida.');
        return;
      }
      await saveStoredBook(file);
      await refreshBooks();
      success(`“${file.name}” se guardó en este navegador.`);
    } catch (err) {
      error(err instanceof Error ? err.message : 'No se pudo guardar el libro.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (book: StoredBookSummary) => {
    try {
      await deleteStoredBook(book.id);
      if (selectedBook?.id === book.id) {
        revokeCurrentUrl();
        setSelectedBook(null);
      }
      await refreshBooks();
      success(`“${book.name}” se eliminó de este navegador.`);
    } catch (err) {
      error(err instanceof Error ? err.message : 'No se pudo eliminar el libro.');
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="books-heading">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-amber-400 font-bold">Biblioteca del DM</p>
          <h1 id="books-heading" className="mt-1 font-serif text-3xl font-bold text-slate-100">Libros y reglas</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Lee los libros de tu Drive compartido o agrega tus propios PDF. Los archivos que subas se guardan solo en este navegador.
          </p>
        </div>
        <div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={saving}
            className="btn btn-primary flex min-h-10 items-center gap-2 px-4 py-2 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {saving ? 'Guardando…' : 'Subir PDF'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            aria-label="Seleccionar libro PDF"
            onChange={handleUpload}
          />
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dungeon-700 bg-dungeon-900/70 px-4 py-3 text-xs leading-5 text-slate-300">
        <p className="max-w-3xl">
          Usa las tarjetas para navegar carpetas y el listado para abrir archivos dentro del lector. Los PDF se muestran con el visor de la app, así que también abren los libros grandes que Drive no puede previsualizar. El índice refleja los archivos detectados en la última actualización.
        </p>
        <a
          href={`https://drive.google.com/drive/folders/${currentDriveFolder.id}`}
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary flex min-h-10 shrink-0 items-center gap-2 px-3 text-xs"
        >
          Abrir carpeta en Drive <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="card space-y-4" aria-labelledby="default-books-heading">
          <div>
            <h2 id="default-books-heading" className="font-serif text-xl font-bold text-amber-300">Carpetas de Drive</h2>
            <p className="mt-1 text-xs text-slate-400">Selecciona una carpeta para abrirla dentro de esta página.</p>
          </div>

          <nav aria-label="Ruta de carpetas de Drive" className="flex flex-wrap items-center gap-1 text-xs">
            {drivePath.map((folder, index) => (
              <React.Fragment key={folder.id}>
                {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />}
                <button
                  type="button"
                  onClick={() => openDriveFolder(folder.id)}
                  aria-current={index === drivePath.length - 1 ? 'page' : undefined}
                  className={`btn min-h-10 rounded-lg px-2.5 ${index === drivePath.length - 1 ? 'text-amber-300' : 'text-slate-400 hover:text-slate-100'}`}
                >
                  {folder.name}
                </button>
              </React.Fragment>
            ))}
          </nav>

          {currentDriveFolder.children.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {currentDriveFolder.children.map(folder => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => openDriveFolder(folder.id)}
                  className="btn btn-secondary flex min-h-12 min-w-0 items-center gap-3 px-3 py-2 text-left"
                >
                  <FolderOpen className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="min-w-0 flex-1 truncate text-xs">{folder.name}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-dungeon-700 px-3 py-4 text-center text-xs text-slate-500">
              Esta carpeta no contiene más subcarpetas.
            </p>
          )}

          {selectedBook?.kind === 'drive-folder' && (
            <button
              type="button"
              onClick={() => setShowDriveContents(value => !value)}
              className="btn btn-secondary min-h-10 px-3 text-xs"
            >
              {showDriveContents ? 'Ocultar' : 'Ver'} vista original de Drive
            </button>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-200">Archivos de esta carpeta</h3>
              <span className="text-xs text-slate-500">{currentDriveFiles.length}</span>
            </div>
            {currentDriveFiles.length > 0 ? (
              <ul className="max-h-72 space-y-2 overflow-y-auto overscroll-contain pr-1">
                {currentDriveFiles.map(file => (
                  <li key={file.id}>
                    <button
                      type="button"
                      onClick={() => readDriveFile(file)}
                      className="btn btn-secondary flex min-h-11 w-full min-w-0 items-center gap-3 px-3 py-2 text-left"
                      aria-label={`Abrir ${file.name} dentro de la aplicación`}
                    >
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0 flex-1 truncate text-xs">{file.name}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-dungeon-700 px-3 py-4 text-center text-xs text-slate-500">
                No se encontraron archivos en el índice de esta carpeta. Usa «Abrir carpeta en Drive» para consultar el contenido actualizado.
              </p>
            )}
          </div>
        </section>

        <section className="card space-y-4" aria-labelledby="uploaded-books-heading">
          <div>
            <h2 id="uploaded-books-heading" className="font-serif text-xl font-bold text-amber-300">Mis libros</h2>
            <p className="mt-1 text-xs text-slate-400">PDF guardados localmente en este dispositivo, hasta {formatSize(MAX_BOOK_FILE_BYTES)} cada uno.</p>
          </div>
          {loading ? (
            <div role="status" className="flex items-center gap-2 py-5 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando biblioteca…
            </div>
          ) : uploadedBooks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-dungeon-700 px-4 py-8 text-center">
              <FileText className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-slate-300">Todavía no hay libros propios</p>
              <p className="mt-1 text-xs text-slate-500">Sube un PDF para leerlo aquí y conservarlo en este navegador.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {uploadedBooks.map(book => (
                <li key={book.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-dungeon-800 bg-dungeon-950/60 p-3">
                  <FileText className="h-5 w-5 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-100">{book.name}</p>
                    <p className="text-xs text-slate-500">{formatSize(book.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void readUploadedBook(book)}
                    className="btn btn-secondary min-h-10 px-3 text-xs"
                    aria-label={`Leer ${book.name}`}
                  >
                    Leer
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(book)}
                    className="btn btn-secondary flex min-h-10 min-w-10 items-center justify-center text-slate-400 hover:text-red-300"
                    aria-label={`Eliminar ${book.name}`}
                    title="Eliminar de este navegador"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {selectedBook && (selectedBook.kind !== 'drive-folder' || showDriveContents) && (
        <section className="overflow-hidden rounded-xl border border-dungeon-700 bg-dungeon-900" aria-label={`Lector: ${selectedBook.title}`}>
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-dungeon-800 px-4 py-3">
            <h2 className="min-w-0 flex-1 truncate font-serif font-bold text-slate-100">{selectedBook.title}</h2>
            <a
              href={selectedBook.url}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary flex min-h-10 items-center gap-2 px-3 text-xs"
            >
              Abrir aparte <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                revokeCurrentUrl();
                setShowDriveContents(false);
                setSelectedBook(null);
              }}
              className="btn btn-secondary min-h-10 px-3 text-xs"
            >
              Cerrar
            </button>
          </header>
          {selectedBook.kind === 'drive-pdf' ? (
            <DrivePdfReader fileId={selectedBook.id} title={selectedBook.title} />
          ) : (
            <iframe
              key={selectedBook.id}
              title={`Lector de ${selectedBook.title}`}
              src={selectedBook.url}
              className="h-[70vh] min-h-[420px] w-full bg-white sm:min-h-[560px]"
            />
          )}
        </section>
      )}
    </section>
  );
};
