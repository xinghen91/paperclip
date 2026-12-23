import { useCallback, useSyncExternalStore } from "react";
import {
  taskCollectionPreferencesStorageKey,
  TASK_COLLECTION_PREFERENCES_CHANGED,
  TASK_COLLECTION_PREFERENCES_VERSION,
} from "../lib/task-collection-preferences";

type StoredViewState = {
  viewMode?: unknown;
  boardGroupBy?: unknown;
} | null;

function readStoredViewState(companyId: string | null, collectionKey: string): StoredViewState {
  try {
    const key = taskCollectionPreferencesStorageKey({ companyId: companyId ?? "__unscoped__", collectionKey });
    const current = localStorage.getItem(key);
    const legacy = localStorage.getItem(companyId ? `${collectionKey}:${companyId}` : collectionKey);
    const envelope = current ? JSON.parse(current) : null;
    const valid = envelope?.version === TASK_COLLECTION_PREFERENCES_VERSION
      && envelope.companyId === (companyId ?? "__unscoped__")
      && envelope.collectionKey === collectionKey;
    return (valid ? envelope.viewState : legacy ? JSON.parse(legacy) : null) as StoredViewState;
  } catch {
    return null;
  }
}

/** Whether the collection's persisted task view is the business-domain board. */
export function useBusinessBoardEnabled(companyId: string | null, collectionKey: string): boolean {
  const getSnapshot = useCallback(() => {
    const viewState = readStoredViewState(companyId, collectionKey);
    return viewState?.viewMode === "board" && viewState?.boardGroupBy === "business";
  }, [companyId, collectionKey]);
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

function subscribe(onChange: () => void) {
  window.addEventListener(TASK_COLLECTION_PREFERENCES_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(TASK_COLLECTION_PREFERENCES_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}
