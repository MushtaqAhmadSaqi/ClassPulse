"use client";

import { useEffect, useState } from "react";
import { useClassPulse } from "@/context/ClassPulseContext";
import {
  detectDeviceInstallState,
  dismissIosInstallGuide,
  type DeviceInstallState,
} from "@/lib/pwa/installState";

export function usePushNotifications() {
  const {
    pushStatus,
    setPushStatus,
    requestBrowserPushPermission,
    disableBrowserPush,
    sendTestNotification,
    preferences,
    updatePreferences,
  } = useClassPulse();

  const [installState, setInstallState] = useState<DeviceInstallState>({
    isIosSafari: false,
    isStandalone: false,
    supportsPush: true,
    isDismissed: false,
  });

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setInstallState(detectDeviceInstallState());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const dismissIosGuide = () => {
    dismissIosInstallGuide();
    setInstallState((prev) => ({ ...prev, isDismissed: true }));
  };

  return {
    pushStatus,
    setPushStatus,
    requestBrowserPushPermission,
    disableBrowserPush,
    sendTestNotification,
    preferences,
    updatePreferences,
    installState,
    dismissIosGuide,
  };
}
