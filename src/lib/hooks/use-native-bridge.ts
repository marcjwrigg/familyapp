"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    FamilyAppAndroid?: {
      enablePhotoBackup(): void;
      disablePhotoBackup(): void;
      getBackupStatus(): string;
    };
  }
}

export function useNativeBridge() {
  useEffect(() => {
    function initBridge() {
      const android = window.FamilyAppAndroid;
      if (!android) return;
      android.enablePhotoBackup();
    }

    // Bridge may already be available
    initBridge();

    // Also listen for the event in case it fires after mount
    window.addEventListener("nativeBridgeReady", initBridge);
    return () => window.removeEventListener("nativeBridgeReady", initBridge);
  }, []);
}
