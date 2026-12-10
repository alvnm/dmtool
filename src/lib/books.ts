export interface BookFileMetadata {
  name: string;
  type: string;
  size: number;
}

export type BookFileValidationError = 'invalid-type' | 'empty' | 'too-large';

export const MAX_BOOK_FILE_BYTES = 100 * 1024 * 1024;

export interface DriveFolderNode {
  id: string;
  name: string;
  children: DriveFolderNode[];
}

/** Árbol público de carpetas del Drive, para navegar sin salir de la app. */
export const DRIVE_BOOK_ROOT: DriveFolderNode = {
  id: '1nOvrMp_12WS0SOxtbLuo-AAL7YgMV19N',
  name: 'DnD Libros',
  children: [
    {
      id: '1KLm2sgQzVyuMlV1S_GKRUrhCXHGPNrFi', name: '3E y 3.5E', children: [
        { id: '1EPdPUTjfyDewQI_WQ0HWk0_YRb1sOG2W', name: 'Inglés', children: [] },
        { id: '1uH6-jvPtAcUXCSEdRvT6G15cPH-_TkOg', name: 'Mapas', children: [] },
        {
          id: '13YvgI1FsbXQ7Qp0UQF6yyEC2zMUZWT6O', name: 'Reinos Olvidados', children: [
            { id: '1TIZKeUCz3sZjrvxidg5sKHmQYL5WTla-', name: 'Mapas', children: [] },
            { id: '12gc8ob-wYb1IaCrl0_LiZcVN0iwIzWac', name: 'Regiones', children: [] },
          ],
        },
      ],
    },
    { id: '1_ke4M3d1Dd-k2-O2FcznZHSro1EFmIV8', name: '4ta Edición', children: [] },
    {
      id: '1aLhijqQzBdr7IIYz3O2yu4zDuf55VdKn', name: '5.5 E', children: [
        { id: '1BoNl3NPRRqkctWxKKRFkpxtZQQCdLz7L', name: "DLC'S", children: [] },
        { id: '1E3ngfHt2uenJhIsmn1bjmBJJTiCOpYM-', name: 'DRAGON DELVES', children: [] },
        { id: '1t71WRTEOGZh9rRqZ2HWQqvC0gwwFxHvL', name: 'FORGOTTEN REALMS', children: [] },
        { id: '1krLw5kHm2CjP0U8DTOdbIPvlvVy4TKBG', name: 'LORWYN', children: [] },
        { id: '1XnGmxKq8KvHRh5YSmD-y5vhvUHFxicZ3', name: 'MANUALS', children: [] },
      ],
    },
    {
      id: '16jC1SwrrqPWTGG4yx3qHMEhx_IAbHT36', name: '5ta Edicion', children: [
        {
          id: '1VanvbVw79SS9_GC6sDzdRBtLFrhxwXoP', name: 'Aventuras', children: [
            {
              id: '1tDRUiAXIu4jRSMIZUzpWDgrq3qg6Qji9', name: 'Homebrew', children: [
                { id: '1duEs705pZJqLq0XcPIVgcCpKgDJMUP55', name: 'Doomed Forgotten Realms', children: [] },
              ],
            },
            { id: '1OAeLRA5rs_pbUR9LZdsOadMUtw1NPDti', name: 'Oficiales', children: [] },
          ],
        },
        { id: '1_5Bt2CSk9XuJJI85zlaE5Hc-7rZCV770', name: 'Escenciales', children: [] },
        {
          id: '1Bm0BCyCI4zBwEpOLRijEtOw7CdwfSRs3', name: 'Herramientas y Miscelaneos', children: [
            { id: '1rd6HZw5ye-tzVgHMS_K0kOJN_ZtAaiXp', name: 'Barajas y Tarjetas', children: [] },
            {
              id: '1-wZ1_fOwcMrph3iSYRgtOIBk4_yTP2pp', name: 'Clases', children: [
                { id: '197GrYW8bq12-BObtYGrOr66eYKT5SF7z', name: 'Subclases', children: [] },
              ],
            },
            { id: '1c1fjgPfl4KjRtbGEGY5fFXIGe8D4vmHn', name: 'Compendios', children: [] },
            { id: '1u6l-am4t41Cp6Z0RU6V0_62LXfg8JvtV', name: 'Diccionario', children: [] },
            { id: '19J9y2h2f-AVcsUsAFeQXIeJY9trQ_TDE', name: 'Hojas', children: [] },
            { id: '1vBKisPJx9OJzveYaUgcEDBkckrF0vZTy', name: 'Tablas', children: [] },
          ],
        },
        { id: '13Sul0Fx6P1FuFMnY3QKXHMcXy5y7iQD7', name: 'Hojas', children: [] },
        { id: '19gKnKuU4SZp1IP_dDSuXrXM9m2KtmDTX', name: 'Pantallas Dm', children: [] },
        {
          id: '1tIjiIKbzgL3fg3gmK75Cl5WPW8Dp6rr1', name: 'Settings', children: [
            { id: '1u9uxQ1kUvRwMp_l-f5ICofWuuqRfNnar', name: 'Arcanum Worlds', children: [] },
            { id: '1drVeoFCobyPUdj3gKZTLifwvzQLsflmZ', name: 'Criticale Role', children: [] },
            { id: '19eU9FcgsOesd16jK7_T7zljVwixbWCGE', name: 'Darksun', children: [] },
            { id: '1leA-cptkhYuYnBoR-kz9N7FjB7Z9FrRK', name: 'Dragonlance', children: [] },
            { id: '1aMdBZd6AkLEfL1v3TeXWJNEcqgQjlpEG', name: 'Eberron', children: [] },
            { id: '1PR1Idv1q0sYDw3eVTXJaXwYlxvADjfKF', name: 'Midgard', children: [] },
            { id: '1Ba1-qRyolpSsnGX6-V6hqE2VDi9Qa0hF', name: 'Ravnica', children: [] },
            { id: '1l_PocZSFPHfOxKAJJtIUYigxXOuQzJ_T', name: 'Reinos Olvidados', children: [] },
            { id: '1OMwG-UFrSH96j5uJx7A2TdCtiAdl1D0C', name: 'Sigil', children: [] },
            { id: '1pX-i2CROmSmszgfsUN1M8NKXgsOEmpOV', name: 'Southlands', children: [] },
            { id: '1k3lOGFlAT33H6mhxswTcXm-95MIPTKMY', name: 'Strixhaven', children: [] },
          ],
        },
        {
          id: '1fqDSVkSOEQ1zoXx-B6iIDYG30PPcc2TN', name: 'Suplementos', children: [
            {
              id: '1IDS-g-q6Zee5NOv-fFzaxABVwN-QObM_', name: 'Bestiarios', children: [
                { id: '1fLubqPvD1rSr8IlMt0ToVXIdLdNFsJ8f', name: 'Homebrew', children: [] },
                { id: '17iEk5Tm_iwwY56QNdbNR060trd9QzGG8', name: 'Oficiales', children: [] },
              ],
            },
            {
              id: '1xi1wSPtBNlOfeyFZzTiY5B8uPkErBMNo', name: 'Expanción de Reglas', children: [
                { id: '1IlRw_6uqRtUnJX0k5foSCckWHrD2-Kh0', name: 'Homebrew', children: [] },
                {
                  id: '1xRNe_TR1QaDM1FccSMwUJ8IGTlb1Vf22', name: 'Oficiales', children: [
                    { id: '1Q-5BAj6OmhGUQxty4I5LEpawu_t5-ynn', name: 'Arcanos Desenterrados', children: [] },
                  ],
                },
              ],
            },
          ],
        },
        { id: '1ptusx69kJIhjb_zdZVkBi8k1TtsiE_Mw', name: 'The GM book of', children: [] },
      ],
    },
  ],
};

export interface DriveBookFile {
  id: string;
  name: string;
  kind: 'drive' | 'document' | 'presentation' | 'spreadsheet';
}

export function driveFilePreviewUrl(file: DriveBookFile): string {
  if (file.kind === 'document') {
    return `https://docs.google.com/document/d/${encodeURIComponent(file.id)}/preview`;
  }
  if (file.kind === 'presentation') {
    return `https://docs.google.com/presentation/d/${encodeURIComponent(file.id)}/preview`;
  }
  if (file.kind === 'spreadsheet') {
    return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(file.id)}/preview`;
  }
  return `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/preview`;
}

/** Los PDF se leen con el visor propio: Drive no previsualiza los libros grandes. */
export function isDrivePdfFile(file: DriveBookFile): boolean {
  return file.name.toLowerCase().endsWith('.pdf');
}

/** URL interna del proxy que entrega el PDF desde Drive (mismo origen, con Range). */
export function drivePdfStreamUrl(fileId: string): string {
  return `/api/books/drive?id=${encodeURIComponent(fileId)}`;
}

export function findDriveFolderPath(folderId: string): DriveFolderNode[] | null {
  const search = (folder: DriveFolderNode, parents: DriveFolderNode[]): DriveFolderNode[] | null => {
    const path = [...parents, folder];
    if (folder.id === folderId) return path;
    for (const child of folder.children) {
      const found = search(child, path);
      if (found) return found;
    }
    return null;
  };

  return search(DRIVE_BOOK_ROOT, []);
}

export function driveFolderUrl(folderId: string): string {
  return `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
}


export async function hasPdfSignature(file: Pick<Blob, 'slice'>): Promise<boolean> {
  return (await file.slice(0, 5).text()) === '%PDF-';
}

export function validateBookFile(file: BookFileMetadata): BookFileValidationError | null {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return 'invalid-type';
  }
  if (file.size <= 0) return 'empty';
  if (file.size > MAX_BOOK_FILE_BYTES) return 'too-large';
  return null;
}
