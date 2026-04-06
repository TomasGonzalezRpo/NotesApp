// services/syncService.ts - Detecta reconexión y sincroniza notas offline
import NetInfo from "@react-native-community/netinfo";
import { notesAPI } from "./api";
import { getUnsynced, markAllSynced } from "./localDb";

type SyncCallback = () => void;

let unsubscribe: (() => void) | null = null;
let isSyncing = false;

export function startNetworkListener(onSyncComplete: SyncCallback): void {
  if (unsubscribe) unsubscribe();

  unsubscribe = NetInfo.addEventListener(async (state) => {
    const isConnected = state.isConnected && state.isInternetReachable;
    if (!isConnected || isSyncing) return;

    isSyncing = true;
    try {
      const pending = await getUnsynced();
      if (pending.length > 0) {
        await notesAPI.sync(
          pending.map((n) => ({ title: n.title, content: n.content })),
        );
        await markAllSynced();
      }
      onSyncComplete();
    } catch (error) {
      console.warn("[Sync] Error:", error);
    } finally {
      isSyncing = false;
    }
  });
}

export function stopNetworkListener(): void {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

export async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return !!(state.isConnected && state.isInternetReachable);
}
