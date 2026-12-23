# DM Companion

Asistente de mesa para dirigir D&D 5e desde el navegador. Reúne en una sola pantalla lo que normalmente anda repartido entre hojas de cálculo, PDFs y notas: iniciativa con temporizadores, inventario y oro del grupo, bestiario SRD, fichas de PNJ, grimorio, generador de tesoros, notas de sesión y una biblioteca para consultar los manuales sin salir de la app.

![Next.js 14](https://img.shields.io/badge/Next.js-14-black?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8?style=flat-square)
![Tests](https://img.shields.io/badge/tests-node%3Atest-2E7D32?style=flat-square)

Está pensada para la mesa, muchas veces desde una tablet con mala conexión. Funciona como PWA instalable, guarda la campaña en el navegador y sigue abriendo la interfaz sin red. Si conectas Supabase, esa misma campaña se sincroniza entre dispositivos y los jugadores pueden seguir el combate en vivo desde `/combat` con un enlace compartido. La interfaz está en español e inglés, con tema oscuro y tema pergamino.

![Panel de DM Companion con la iniciativa activa, el grupo y las notas de la sesión](docs/images/dashboard.png)

## Contenido

| Herramienta | Para qué sirve |
| --- | --- |
| Panel | Resumen de la sesión: iniciativa activa, PNJ, notas y accesos rápidos. |
| Iniciativa | Turnos, iniciativa, PG y condiciones, con temporizadores que descuentan rondas. |
| Grupo | Personajes jugadores, niveles y estado del grupo, con la hoja de personaje adjunta. |
| PNJ | Fichas de PNJ con generador de nombres y trasfondo. |
| Bestiario | Monstruos del SRD con búsqueda y filtro por CR; se pueden enviar al combate. |
| Grimorio | Hechizos con búsqueda, filtro por nivel y escuela, y conjuros propios. |
| Biblioteca | Manuales y aventuras para leer dentro de la app. |
| Homebrew | Contenido casero: monstruos, objetos, conjuros, razas, clases y reglas de la casa. |
| Inventario | Objetos, oro y asignación entre personajes. |
| Tesoros | Botín y objetos mágicos por tramo de nivel, con tirada afortunada opcional. |
| Herramientas | Dados, nombres aleatorios, reglas rápidas y efectos de sonido. |

### Biblioteca

Tiene dos fuentes:

- Los PDF que subes se quedan en tu navegador, en IndexedDB, y nunca se envían a un servidor.
- Los manuales de la carpeta compartida de Google Drive se leen desde Drive a través de un proxy propio. Los libros grandes, que Drive ya no puede previsualizar, se abren con un visor PDF.js incluido en la app.

### Homebrew

Cada tipo de contenido se define como una plantilla de campos. La sección dibuja el formulario desde esa plantilla, guarda las entradas con la campaña y permite enviar una copia al bestiario, al inventario o al grimorio. También exporta e importa packs en JSON para pasarlos a otra mesa.

### Atajos

| Atajo | Acción |
| --- | --- |
| `Ctrl/Cmd + K` | Abre el buscador global. |
| `Ctrl/Cmd + S` | Descarga un respaldo JSON de la campaña. |
| Modo Focus | Oculta las barras para aprovechar toda la pantalla en la mesa. |

## Puesta en marcha

Necesitas Node 22 o superior (lo exige `@supabase/supabase-js`).

```bash
npm install
npm run dev
```

La app queda en http://localhost:3000.

Sin variables de entorno arranca en modo local: datos de ejemplo, almacenamiento del navegador y ninguna llamada a la nube.

## Conectar Supabase (opcional)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ejecuta `supabase/schema.sql` en el SQL Editor del proyecto. Crea las tablas de campaña, monstruos, hechizos, PNJ, objetos, encuentros, combatientes y notas, con RLS y datos de ejemplo.
3. Aplica las migraciones de `supabase/migrations`:

   | Archivo | Contenido |
   | --- | --- |
   | `0001_security_hardening.sql` | Endurecimiento de permisos y políticas. |
   | `0002_campaign_sync.sql` | Sincronización de la campaña entre dispositivos. |
   | `0003_homebrew.sql` | Tabla `homebrew_entries` con RLS por campaña. |

4. Copia `.env.local.example` a `.env.local` y completa la URL y la clave anon del proyecto:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
```

Con esas dos variables la app pasa a pedir sesión, sincroniza la campaña y expone la vista de combate para jugadores.

## Despliegue

El proyecto está preparado para Vercel. Importa el repositorio, añade las variables de Supabase si las vas a usar y despliega; cada `git push` a `main` publica una versión nueva.

`prebuild` copia el worker de PDF.js a `public/`, así que el visor de la biblioteca funciona sin pasos manuales.

## Mapa del código

```
src/
  app/          rutas: página principal, /combat, /login y API
  components/   una carpeta por herramienta
  lib/          dominio, sincronización, seguridad y almacenamiento
  types/        tipos de D&D 5e
supabase/       esquema SQL y migraciones
tests/          pruebas con node:test
docs/           estándares, notas para agentes y actas de decisiones
public/         iconos, manifest y service worker
scripts/        utilidades de build y mantenimiento
```

Las herramientas pesadas se cargan con `next/dynamic` solo al abrir su pestaña. El cliente de Supabase, la lógica de campaña y los datos de ejemplo viven en `src/lib`; la UI no habla con la base de datos directamente.

## Comprobaciones

```bash
npm run typecheck
npm test
npm run lint
```

También hay `npm run secrets:scan` para buscar credenciales filtradas y `npm run audit:deps` para revisar vulnerabilidades altas en dependencias.

## Documentación

- Las decisiones que afectan a varios módulos se registran como actas en `docs/committees/`.
- Los criterios de rendimiento, accesibilidad y UX están en `docs/agents/standards.md`.
