"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    FamilyAppAndroid?: {
      setUserId(userId: string): void;
      enablePhotoBackup(): void;
      disablePhotoBackup(): void;
      getBackupStatus(): string;
    };
  }
}

export function useNativeBridge() {
  useEffect(() => {
    async function initBridge() {
      const android = window.FamilyAppAndroid;
      if (!android) return;

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        android.setUserId(user.id);
        android.enablePhotoBackup();
      }
    }

    initBridge();

    window.addEventListener("nativeBridgeReady", () => initBridge());
    return () =>
      window.removeEventListener("nativeBridgeReady", () => initBridge());
  }, []);
}
