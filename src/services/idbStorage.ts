import { get, set, del } from 'idb-keyval';
import type { StudyMaterial } from '../types';

const MATERIALS_IDB_KEY = 'wissen_materials_idb_v1';

/**
 * Persists large extracted study materials (e.g., 60-page PDFs) in IndexedDB
 * so localStorage never hits its ~5MB quota limit.
 */
export async function saveMaterialsToIdb(materials: StudyMaterial[]): Promise<void> {
  try {
    await set(MATERIALS_IDB_KEY, materials);
  } catch {
    // Graceful no-op in private/restricted browsers without IndexedDB
  }
}

export async function loadMaterialsFromIdb(): Promise<StudyMaterial[] | null> {
  try {
    const stored = await get<StudyMaterial[]>(MATERIALS_IDB_KEY);
    return Array.isArray(stored) ? stored : null;
  } catch {
    return null;
  }
}

export async function clearMaterialsFromIdb(): Promise<void> {
  try {
    await del(MATERIALS_IDB_KEY);
  } catch {
    // ignore
  }
}
