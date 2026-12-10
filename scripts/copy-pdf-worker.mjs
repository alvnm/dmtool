/**
 * Copia el worker de PDF.js a `public/` para servirlo como archivo estático.
 *
 * Next intenta minificar el `.mjs` del worker cuando se importa con
 * `new URL(..., import.meta.url)` y Terser falla con un módulo ESM. Servirlo
 * desde `public/` evita ese paso y mantiene el worker en el mismo origen.
 * Se ejecuta en `predev` y `prebuild`, así que sigue a la versión instalada.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const source = 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs';
// Extensión .js para que cualquier servidor lo entregue como JavaScript.
const target = 'public/pdf.worker.min.js';

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`pdf.worker.min.js copiado a ${target}`);
