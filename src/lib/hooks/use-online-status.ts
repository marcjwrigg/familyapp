"use client";

import { useEffect, useSyncExternalStore } from "react";

let online = typeof navigator !== "undefined" ? navigator.onLine : true;
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return online;
}

function getServerSnapshot() {
  return true;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    online = true;
    listeners.forEach((l) => l());
  });
  window.addEventListener("offline", () => {
    online = false;
    listeners.forEach((l) => l());
  });
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
