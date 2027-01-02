import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { normaliseSpeechRms, type VoiceAudioCapabilities } from "./voiceAudio";

export type PermissionName = "microphone" | "location" | "notifications" | "usage-stats" | "health-connect";
export type PermissionStatus = "not-requested" | "granted" | "available" | "denied" | "permanently-denied" | "unavailable";
export type PermissionResult = { status: PermissionStatus; canAskAgain: boolean; explanation: string };
type LocationResult = { latitude: number; longitude: number; accuracy?: number; timestamp?: number };
export type DigitalWellbeingUsage = {
  days: number; periodStart: number; periodEnd: number; totalForegroundMs: number;
  appCount: number; source: string; limitations: string;
  apps: Array<{ packageName: string; appName: string; foregroundMs: number; lastUsedAt: number }>;
};
type SpeechResult = { text?: string; isFinal?: boolean; language?: string; confidence?: number; error?: string; fatal?: boolean; rmsDb?: number; reason?: string };
export type BackgroundWorkStatus = {
  maintenanceState: string;
  autonomyState: string;
  manualState: string;
  lastSyncStatus: string;
  lastSyncMessage: string;
  lastAttemptAt: number;
  lastSuccessAt: number;
  lastAlertCount: number;
  lastHttpStatus: number;
  configured: boolean;
  executionModel: string;
};

type NativeRuntimePlugin = {
  startVoiceSession(): Promise<{ started: boolean; reason?: string }>;
  stopVoiceSession(): Promise<void>;
  pauseVoiceSession(): Promise<void>;
  startSpeechRecognition(options: { language: string }): Promise<{ started: boolean; reason?: string }>;
  stopSpeechRecognition(): Promise<void>;
  getCurrentLocation(): Promise<LocationResult>;
  getPermissionStatus(options: { permission: PermissionName }): Promise<PermissionResult>;
  requestPermission(options: { permission: PermissionName }): Promise<PermissionResult>;
  openAppSettings(): Promise<void>;
  getExactAlarmStatus(): Promise<{ required: boolean; granted: boolean; explanation: string }>;
  getSpeechRecognitionStatus(): Promise<{ available: boolean; explanation: string }>;
  getVoiceAudioCapabilities(): Promise<VoiceAudioCapabilities>;
  openExactAlarmSettings(): Promise<void>;
  scheduleBackgroundMaintenance(): Promise<{ scheduled: boolean }>;
  getNetworkState(): Promise<{ connected: boolean; type: string }>;
  getDigitalWellbeingUsage(options: { days: number }): Promise<DigitalWellbeingUsage>;
  configureAutonomySync(options: { workerUrl: string; monitorToken: string }): Promise<{ scheduled: boolean; intervalHours: number; security: string }>;
  stopAutonomySync(): Promise<void>;
  runAutonomySyncNow(): Promise<{ scheduled: boolean; mode: string }>;
  getBackgroundWorkStatus(): Promise<BackgroundWorkStatus>;
  addListener(eventName: "speechResult" | "speechStart" | "speechError" | "speechReady" | "speechRms" | "voiceSessionStopped" | "voiceSessionPaused", listenerFunc: (event: SpeechResult) => void): Promise<PluginListenerHandle>;
};

const NativeRuntime = registerPlugin<NativeRuntimePlugin>("NativeRuntime");
const isAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

function permissionError(permission: PermissionName, status: PermissionStatus): string {
  const labels: Record<PermissionName, string> = {
    microphone: "Microphone", location: "Location", notifications: "Notifications",
    "usage-stats": "Digital Wellbeing / Usage Access", "health-connect": "Health Connect",
  };
  const label = labels[permission];
  if (status === "permanently-denied") return `${label} permission is blocked. Open Android Settings → Apps → LIFE OS → Permissions and allow it.`;
  if (status === "denied") return `${label} permission was denied. You can retry from Settings → Permissions & External Access.`;
  if (status === "unavailable") return `${label} access is unavailable on this device.`;
  return `${label} permission has not been granted.`;
}

export async function getPermissionStatus(permission: PermissionName): Promise<PermissionResult> {
  if (isAndroid()) return NativeRuntime.getPermissionStatus({ permission });
  if (permission === "usage-stats" || permission === "health-connect") return { status: "unavailable", canAskAgain: false, explanation: `${permission === "usage-stats" ? "Android Usage Access" : "Health Connect"} is available only in the native Android application.` };
  if (permission === "notifications") {
    if (!("Notification" in window)) return { status: "unavailable", canAskAgain: false, explanation: "This browser does not support notifications." };
    const value = Notification.permission;
    return { status: value === "granted" ? "granted" : value === "denied" ? "denied" : "not-requested", canAskAgain: value !== "denied", explanation: "Browser notification permission." };
  }
  if (permission === "microphone" && !navigator.mediaDevices?.getUserMedia) return { status: "unavailable", canAskAgain: false, explanation: "Microphone capture is not supported by this browser." };
  if (permission === "location" && !navigator.geolocation) return { status: "unavailable", canAskAgain: false, explanation: "Location is not supported by this browser." };
  try {
    const queryName = permission === "microphone" ? "microphone" : "geolocation";
    const result = await navigator.permissions?.query({ name: queryName } as PermissionDescriptor);
    if (!result) return { status: "not-requested", canAskAgain: true, explanation: "The browser does not expose permission status; it will ask when this feature is used." };
    return { status: result.state === "granted" ? "granted" : result.state === "denied" ? "denied" : "not-requested", canAskAgain: result.state !== "denied", explanation: "Browser permission state." };
  } catch {
    return { status: "not-requested", canAskAgain: true, explanation: "Permission status is not exposed by this browser." };
  }
}

export async function requestPermission(permission: PermissionName): Promise<PermissionResult> {
  if (isAndroid()) return NativeRuntime.requestPermission({ permission });
  if (permission === "usage-stats" || permission === "health-connect") return { status: "unavailable", canAskAgain: false, explanation: `${permission === "usage-stats" ? "Android Usage Access" : "Health Connect"} requires the native Android application.` };
  try {
    if (permission === "notifications") {
      if (!("Notification" in window)) return { status: "unavailable", canAskAgain: false, explanation: "Notifications are unavailable." };
      const value = await Notification.requestPermission();
      return { status: value === "granted" ? "granted" : value === "denied" ? "denied" : "not-requested", canAskAgain: value !== "denied", explanation: "Browser notification permission." };
    }
    if (permission === "microphone") {
      if (!navigator.mediaDevices?.getUserMedia) return { status: "unavailable", canAskAgain: false, explanation: "Microphone capture is unavailable." };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return { status: "granted", canAskAgain: true, explanation: "Microphone permission granted." };
    }
    if (!navigator.geolocation) return { status: "unavailable", canAskAgain: false, explanation: "Location is unavailable." };
    await new Promise<void>((resolve, reject) => navigator.geolocation.getCurrentPosition(() => resolve(), error => reject(new Error(error.message)), { timeout: 12000, maximumAge: 60000 }));
    return { status: "granted", canAskAgain: true, explanation: "Location permission granted." };
  } catch (error) {
    const status = await getPermissionStatus(permission).catch(() => null);
    const mapped = status?.status === "permanently-denied" ? "permanently-denied" : "denied";
    return { status: mapped, canAskAgain: status?.canAskAgain ?? true, explanation: error instanceof Error ? error.message : permissionError(permission, mapped) };
  }
}

export async function openAppSettings(): Promise<void> {
  if (isAndroid()) await NativeRuntime.openAppSettings();
}

export async function getExactAlarmStatus(): Promise<{ required: boolean; granted: boolean; explanation: string }> {
  if (isAndroid()) return NativeRuntime.getExactAlarmStatus();
  return { required: false, granted: true, explanation: "Exact alarm special access is not applicable on this platform." };
}

export async function getVoiceAudioCapabilities(): Promise<VoiceAudioCapabilities> {
  if (isAndroid()) {
    try { return await NativeRuntime.getVoiceAudioCapabilities(); }
    catch { return { platform: "android", recognizerAvailable: false, echoCancellerAvailable: false, noiseSuppressorAvailable: false, automaticGainControlAvailable: false, captureLevelMeter: "unavailable", processingOwner: "unavailable", note: "Android audio capability information could not be read." }; }
  }
  const web = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const available = !!(web.SpeechRecognition || web.webkitSpeechRecognition);
  return { platform: Capacitor.getPlatform(), recognizerAvailable: available, echoCancellerAvailable: false, noiseSuppressorAvailable: false, automaticGainControlAvailable: false, captureLevelMeter: available ? "speech-activity-estimate" : "unavailable", processingOwner: available ? "browser" : "unavailable", note: available ? "The browser manages its own microphone processing; Life-OS does not receive raw audio samples." : "Speech recognition is unavailable on this platform." };
}

export async function getSpeechRecognitionStatus(): Promise<{ available: boolean; explanation: string }> {
  if (isAndroid()) return NativeRuntime.getSpeechRecognitionStatus();
  const web = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const available = !!(web.SpeechRecognition || web.webkitSpeechRecognition);
  return { available, explanation: available ? "Browser speech recognition is exposed by this browser." : "This browser does not expose speech recognition. Spoken input is unavailable here." };
}

export async function openExactAlarmSettings(): Promise<void> {
  if (isAndroid()) await NativeRuntime.openExactAlarmSettings();
}

export async function getNativeCurrentLocation(): Promise<LocationResult | null> {
  if (!isAndroid()) return null;
  return NativeRuntime.getCurrentLocation();
}

export async function startNativeVoiceSession(): Promise<void> {
  if (!isAndroid()) return;
  const result = await NativeRuntime.startVoiceSession();
  if (!result.started) throw new Error(result.reason || "Android could not start the visible voice session.");
}

export async function stopNativeVoiceSession(): Promise<void> {
  if (!isAndroid()) return;
  await NativeRuntime.stopVoiceSession();
}

/** Keeps the visible foreground-service notification but stops microphone capture. */
export async function pauseNativeVoiceSession(): Promise<void> {
  if (!isAndroid()) return;
  await NativeRuntime.pauseVoiceSession();
}

export async function addNativeVoiceSessionListener(
  eventName: "voiceSessionPaused" | "voiceSessionStopped",
  listener: (event: { reason?: string }) => void,
): Promise<PluginListenerHandle | null> {
  if (!isAndroid()) return null;
  return NativeRuntime.addListener(eventName, listener);
}

export async function startNativeSpeechRecognition(language: string, handlers: {
  onText: (text: string, isFinal: boolean, confidence?: number) => void;
  onSpeechStart?: () => void;
  onAudioLevel?: (level: number) => void;
  onSessionStopped?: () => void;
  onError: (message: string, fatal?: boolean) => void;
}): Promise<() => void> {
  if (!isAndroid()) throw new Error("Native Android speech recognition is unavailable on this platform.");
  let stopped = false;
  const handles: PluginListenerHandle[] = [];
  try {
    handles.push(await NativeRuntime.addListener("speechResult", event => { if (!stopped && event.text) handlers.onText(event.text, event.isFinal === true, typeof event.confidence === "number" ? event.confidence : undefined); }));
    handles.push(await NativeRuntime.addListener("speechStart", () => { if (!stopped) handlers.onSpeechStart?.(); }));
    handles.push(await NativeRuntime.addListener("speechRms", event => { if (!stopped && typeof event.rmsDb === "number") handlers.onAudioLevel?.(normaliseSpeechRms(event.rmsDb)); }));
    handles.push(await NativeRuntime.addListener("speechError", event => { if (!stopped && event.error) handlers.onError(event.error, event.fatal === true); }));
    handles.push(await NativeRuntime.addListener("voiceSessionStopped", () => { if (!stopped) handlers.onSessionStopped?.(); }));
    const result = await NativeRuntime.startSpeechRecognition({ language });
    if (!result.started) throw new Error(result.reason || "Android speech recognition could not start.");
  } catch (error) {
    stopped = true;
    await Promise.all(handles.map(handle => handle.remove().catch(() => {})));
    throw error;
  }
  return () => {
    if (stopped) return;
    stopped = true;
    handlers.onAudioLevel?.(0);
    void Promise.all(handles.map(handle => handle.remove().catch(() => {})));
    void NativeRuntime.stopSpeechRecognition().catch(() => {});
  };
}

export async function scheduleNativeBackgroundMaintenance(): Promise<void> {
  if (!isAndroid()) return;
  await NativeRuntime.scheduleBackgroundMaintenance();
}

export async function getNativeNetworkState(): Promise<{ connected: boolean; type: string } | null> {
  if (!isAndroid()) return null;
  return NativeRuntime.getNetworkState();
}

/** Reads battery status where the browser exposes the Battery Status API. */
export async function getDeviceBatteryStatus(): Promise<{ percent: number; charging: boolean; observedAt: number } | null> {
  if (typeof navigator === "undefined") return null;
  const batteryNavigator = navigator as Navigator & {
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
  };
  if (typeof batteryNavigator.getBattery !== "function") return null;
  try {
    const battery = await batteryNavigator.getBattery();
    if (!Number.isFinite(battery.level)) return null;
    return {
      percent: Math.round(Math.max(0, Math.min(1, battery.level)) * 100),
      charging: battery.charging === true,
      observedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

/** Reads app foreground-duration summaries from Android UsageStatsManager. */
export async function getDigitalWellbeingUsage(days = 7): Promise<DigitalWellbeingUsage> {
  if (!isAndroid()) throw new Error("Digital Wellbeing usage summaries require the native Android application.");
  return NativeRuntime.getDigitalWellbeingUsage({ days: Math.max(1, Math.min(30, days)) });
}

export const isNativeAndroid = isAndroid;
export { permissionError };


export async function configureNativeAutonomySync(options: { workerUrl: string; monitorToken: string }): Promise<void> {
  if (!isAndroid()) return;
  const result = await NativeRuntime.configureAutonomySync(options);
  if (!result.scheduled) throw new Error("Android could not schedule the background intelligence inbox.");
}

export async function stopNativeAutonomySync(): Promise<void> {
  if (!isAndroid()) return;
  await NativeRuntime.stopAutonomySync();
}


export async function getNativeBackgroundWorkStatus(): Promise<BackgroundWorkStatus | null> {
  if (!isAndroid()) return null;
  return NativeRuntime.getBackgroundWorkStatus();
}

export async function runNativeAutonomySyncNow(): Promise<void> {
  if (!isAndroid()) return;
  const result = await NativeRuntime.runAutonomySyncNow();
  if (!result.scheduled) throw new Error("Android could not queue a background alert sync.");
}
