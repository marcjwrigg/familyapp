"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getPushSupport,
  getCurrentSubscription,
  subscribeToPush,
  unsubscribeFromPush,
  type PushSupport,
} from "@/lib/push-notifications";

interface UsePushNotificationsReturn {
  supported: boolean;
  permission: PushSupport["permission"];
  subscribed: boolean;
  loading: boolean;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

export function usePushNotifications(): UsePushNotificationsReturn {
  const [support, setSupport] = useState<PushSupport>({
    supported: false,
    permission: "unsupported",
  });
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pushSupport = getPushSupport();
    setSupport(pushSupport);

    if (pushSupport.supported) {
      getCurrentSubscription().then((sub) => {
        setSubscribed(!!sub);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, []);

  const subscribe = useCallback(async () => {
    setLoading(true);
    const success = await subscribeToPush();
    if (success) {
      setSubscribed(true);
      setSupport(getPushSupport());
    }
    setLoading(false);
  }, []);

  const unsubscribe = useCallback(async () => {
    setLoading(true);
    const success = await unsubscribeFromPush();
    if (success) {
      setSubscribed(false);
    }
    setLoading(false);
  }, []);

  return {
    supported: support.supported,
    permission: support.permission,
    subscribed,
    loading,
    subscribe,
    unsubscribe,
  };
}
