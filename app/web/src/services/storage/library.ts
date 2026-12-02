// Local "My Experiments" library stored in IndexedDB (with memory fallback).
// Keeps every experiment immediately accessible on the home screen — zero login, zero subscription.
import { currentExperiment, type Workspace } from "../../state/workspace";

const DB_NAME = "desvtag-library";
const STORE = "experiments";
const DB_VERSION = 1;

export type ExperimentMode = "doe" | "tukey";

export interface SavedExperimentEntry {
  projectId: string;
  name: string;
  mode: ExperimentMode;
  factorCount: number;
  responseCount: number;
  rowCount: number;
  updatedAt: string;
  workspace: Workspace;
}

export function experimentModeOf(ws: Workspace): ExperimentMode {
  const exp = currentExperiment(ws);
  if (exp.path === "compare" || exp.crd !== null) return "tukey";
  return "doe";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "projectId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listLibraryExperiments(): Promise<SavedExperimentEntry[]> {
  try {
    const items = (await withStore("readonly", (s) => s.getAll())) as SavedExperimentEntry[];
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function loadLibraryExperiment(projectId: string): Promise<Workspace | null> {
  try {
    const item = (await withStore("readonly", (s) => s.get(projectId))) as
      | SavedExperimentEntry
      | undefined;
    return item?.workspace ?? null;
  } catch {
    return null;
  }
}

export async function saveLibraryExperiment(workspace: Workspace, now: string): Promise<void> {
  if (!workspace.projectId || workspace.projectId === "p-initial") return;
  const exp = currentExperiment(workspace);
  const name = workspace.name.trim() || exp.name.trim() || "Untitled";
  const entry: SavedExperimentEntry = {
    projectId: workspace.projectId,
    name,
    mode: experimentModeOf(workspace),
    factorCount: exp.factors.length,
    responseCount: exp.responses.length,
    rowCount: exp.rows.length,
    updatedAt: now,
    workspace: { ...workspace, name },
  };
  try {
    await withStore("readwrite", (s) => s.put(entry));
  } catch {
    // Storage unavailable (private browsing / quota): keep working in memory.
  }
}

export async function deleteLibraryExperiment(projectId: string): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.delete(projectId));
  } catch {
    // Ignore when storage is unavailable.
  }
}
