"use client";

import { useNativeBridge } from "@/lib/hooks/use-native-bridge";

export function NativeBridge() {
  useNativeBridge();
  return null;
}
