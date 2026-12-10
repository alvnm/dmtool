/**
 * /api/books/drive — sirve un PDF público del Drive compartido para el lector
 * propio de la app.
 *
 * Google Drive deja de ofrecer vista previa embebida para los libros grandes
 * («Este archivo es demasiado grande para obtener una vista previa»), así que
 * el navegador no puede usar /preview. Este proxy descarga el archivo desde
 * Drive en nombre del usuario y lo entrega en el mismo origen, con soporte de
 * Range para que PDF.js cargue solo las páginas que necesita.
 *
 * Seguridad:
 *  - Solo se sirven IDs presentes en el índice `driveBookFiles.json`; nunca una
 *    URL arbitraria (evita un proxy abierto / SSRF).
 *  - La sesión la exige el middleware global: la ruta no es pública.
 *  - Se reescriben cabeceras (tipo y nombre) y no se reenvía ninguna del cliente.
 */
import { NextResponse, type NextRequest } from 'next/server';
import driveBookFiles from '@/data/driveBookFiles.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface IndexedDriveFile {
  id: string;
  name: string;
  kind: string;
}

const INDEX = driveBookFiles as Record<string, IndexedDriveFile[]>;

const INDEXED_PDFS = new Map<string, IndexedDriveFile>();
for (const files of Object.values(INDEX)) {
  for (const file of files) {
    if (file.kind === 'drive' && file.name.toLowerCase().endsWith('.pdf')) {
      INDEXED_PDFS.set(file.id, file);
    }
  }
}

const DRIVE_ID = /^[A-Za-z0-9_-]{20,}$/;
const UPSTREAM = 'https://drive.google.com/uc?export=download&id=';

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const file = DRIVE_ID.test(id) ? INDEXED_PDFS.get(id) : undefined;
  if (!file) {
    return NextResponse.json({ error: 'Libro no encontrado en el índice de Drive.' }, { status: 404 });
  }

  const range = req.headers.get('range');
  let upstream: Response;
  try {
    upstream = await fetch(UPSTREAM + encodeURIComponent(id), {
      redirect: 'follow',
      cache: 'no-store',
      headers: range ? { Range: range } : undefined,
    });
  } catch {
    return NextResponse.json({ error: 'No se pudo contactar con Google Drive.' }, { status: 502 });
  }

  const upstreamType = upstream.headers.get('content-type') ?? '';
  // Drive responde HTML cuando pide confirmación o cuando deniega el acceso.
  if (!upstream.body || (upstream.ok === false && upstream.status !== 206) || upstreamType.includes('text/html')) {
    await upstream.body?.cancel().catch(() => {});
    return NextResponse.json({ error: 'Drive no entregó el archivo. Revisa sus permisos.' }, { status: 502 });
  }

  const headers = new Headers();
  headers.set('Content-Type', 'application/pdf');
  headers.set('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'private, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');

  for (const name of ['content-length', 'content-range', 'etag', 'last-modified'] as const) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  return new Response(upstream.body, { status: upstream.status, headers });
}
