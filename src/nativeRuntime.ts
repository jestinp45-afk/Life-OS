import { Capacitor, registerPlugin } from "@capacitor/core";

export type NativeRuntimePlugin = {
  startVoiceSession(): Promise<{ started: boolean; reason?: string }>;
  stopVoiceSession(): Promise<void>;
  scheduleBackgroundMaintenance(): Promise<{ scheduled: boolean }>;
  getNetworkState(): Promise<{ connected: boolean; type: string }>;
};

const NativeRuntime = registerPlugin<NativeRuntimePlugin>("NativeRuntime");

export async function startNativeVoiceSession(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
  const result = await NativeRuntime.startVoiceSession();
  if (!result.started) throw new Error(result.reason || "Android could not start the voice foreground service.");
}

export async function stopNativeVoiceSession(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
  await NativeRuntime.stopVoiceSession();
}

export async function scheduleNativeBackgroundMaintenance(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
  await NativeRuntime.scheduleBackgroundMaintenance();
}

export async function getNativeNetworkState(): Promise<{ connected: boolean; type: string } | null> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return null;
  return NativeRuntime.getNetworkState();
}
