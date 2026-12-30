import { useSyncExternalStore } from "react";
import { snapshot, subscribe } from "../services/authSyncService";
import { backupDue, lastBackup, parseNote, readNote, subscribeNote } from "../services/backup";
import type { Progress } from "../types";

export function useBackup(p: Progress, at: number) {
  const note = parseNote(useSyncExternalStore(subscribeNote, readNote, readNote));
  // A signed-in player's progress is already in the cloud.
  const cloud = !!useSyncExternalStore(subscribe, snapshot, snapshot).user;
  // The app clock ticks every 30 seconds, so a tap made just now can be newer than it.
  const tapped = Math.max(note.at ?? 0, note.later ?? 0);
  const now = tapped > at && tapped - at < 60_000 ? tapped : at;
  return { due: cloud ? null : backupDue(p, note, now), last: lastBackup(p, note, now) };
}

export const backupDay = (last: number) => {
  const date = new Date(last);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};
