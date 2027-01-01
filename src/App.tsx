import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Bot, CalendarDays, HeartPulse, Wallet, GraduationCap, BookOpen, Users, Files, ChartNoAxesCombined, Settings, Plus, Send, Download, Trash2, Pencil, Apple, Pill, Moon, Smile, BriefcaseBusiness, Smartphone, FileText, X, Bell, BellOff, Activity, Mic, MicOff, CloudSun, Search, Home, LayoutDashboard, Sparkles, Wifi, WifiOff, LogIn, LogOut, ShieldCheck, History, PlusCircle, Square, Bookmark, Target, ClipboardList, Volume2 } from "lucide-react";
import { AGENTS, NAV, initial } from "./data";
import { load, save, backup, restore, clearData, expectAway, secureStore } from "./storage";
import { runAll, brainReply, byPriority } from "./agents/engine";
import { buildPersonalIntelligence, feedbackForReply } from "./agents/intelligence";
import { buildProactiveBrief, buildProactiveConversation, buildProactiveDashboard, type ProactiveKind } from "./agents/proactive";
import { coordinateAgents } from "./agents/collaboration";
import { buildCentralOrchestration } from "./agents/orchestration";
import { sharedGroups, GROUPS } from "./agents/online";
import { buildPatterns } from "./patterns";
import { isToday, thisMonth, today, weekStart } from "./dates";
import { toggleTask } from "./tasks";
import { syncReminders, reminderId } from "./reminders";
import { LocalNotifications } from "@capacitor/local-notifications";
import Coach from "./Coach";
import { extract } from "./extract";
import { FORMS, defaults, type Kind, type ListKey } from "./forms";
import { Findings, Setting } from "./parts";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { total, uid } from "./util";
import More from "./More";
import type { Data, AgentId, Task, Action, Profile, AutonomyAlert } from "./types";
import { getWeather, getWeatherForCity } from "./integrations";
import { createMemory, normaliseMemory, searchMemories, type MemoryCategory, type MemoryScope, memoryLabel } from "./memory";
import { buildAdaptiveSummary } from "./adaptive";
import { startVoiceSession, resolveSpeechLanguage } from "./voice";
import { getPermissionStatus, requestPermission, startNativeVoiceSession, stopNativeVoiceSession, pauseNativeVoiceSession, addNativeVoiceSessionListener, scheduleNativeBackgroundMaintenance, configureNativeAutonomySync, stopNativeAutonomySync, getVoiceAudioCapabilities, isNativeAndroid, type PermissionName } from "./nativeRuntime";
import PermissionCenter from "./PermissionCenter";
import { runAssistantManagers, buildManagerReviewSummary, managerDashboard, type ManagerCycle } from "./managers";
import LifeModules from "./LifeModules";
import AutonomousManagement from "./AutonomousManagement";
import SocialMedia from "./SocialMedia";
import AutonomyCenter from "./AutonomyCenter";
import ResearchCenter from "./ResearchCenter";
import GlobalOpportunities from "./GlobalOpportunities";
import { getAutonomyDeviceToken, getAutonomyPreferences, getAutonomyAlerts, saveAutonomyPreferences, runAutonomyNow } from "./autonomyService";
import { askOnline } from "./agents/online";
import { planCentralRequest, createBrainRunRecord } from "./brain";
import { opportunityReminderTime } from "./opportunityUtils";
import { hasAuthConfiguration, initAuth, signInWithEmail, signOutAccount, signUpWithEmail, subscribeToAuthChanges, getAuthSession, type AuthSession } from "./auth";
import { uploadEncryptedCloudBackup, restoreEncryptedCloudBackup } from "./cloudSync";
import CompanionOrb from "./CompanionOrb";
import CompanionDailyBrief from "./CompanionDailyBrief";
import CompanionVoiceSettings from "./CompanionVoiceSettings";
import { discoverCompanionVoices, resolveOutputLanguage, selectedVoiceIndex, setVoiceProfile, type CompanionVoice } from "./companionVoice";
import type { VoiceAudioCapabilities } from "./voiceAudio";
import { outputActivityFromSpeechProgress, shouldStopVoiceOnBackground } from "./voiceAudio";

const icons: any = { home: Sparkles, life: LayoutDashboard, intelligence: BrainCircuit, agents: Bot, settings: Settings };
const mark = (log: string[] | undefined, date: string, on: boolean) => [...(log || []).filter(x => x !== date), ...(on ? [date] : [])].slice(-90);

const LIFE_GROUPS: [string, string][] = [
  ["plan", "Plan"], ["wellbeing", "Wellbeing"], ["growth", "Growth"], ["manage", "Manage"], ["tools", "Tools"],
];
const LIFE_SUBVIEWS: Record<string, [string, string][]> = {
  plan: [["planner", "Planner"], ["automation", "Automation"]],
  wellbeing: [["health", "Health"], ["personal", "Personal"], ["spiritual", "Spiritual"]],
  growth: [["learning", "Study & Career"], ["finance", "Finance"], ["research", "Research"]],
  manage: [["management", "Life management"]],
  tools: [["tools", "Personal tools"], ["social", "Social media"]],
};
const AGENT_AREAS = ["All", ...Array.from(new Set(AGENTS.map(a => a.area)))];

export default function App() {
  const [lifeGroup, setLifeGroup] = useState("plan");
  const [lifeView, setLifeView] = useState("planner");
  const [agentArea, setAgentArea] = useState("All");
  const [agent, setAgent] = useState<AgentId>("routine");
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState("home");
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("");
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const onlineWorkerReady = Boolean(import.meta.env.VITE_AI_WORKER_URL?.trim());
  const onlineActive = authReady && Boolean(authSession) && d.settings.online && onlineWorkerReady;
  const autonomyServiceActive = authReady && Boolean(authSession) && onlineWorkerReady;
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [opportunityRefreshing, setOpportunityRefreshing] = useState(false);
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<Kind | "">("");
  const [form, setForm] = useState<any>({});
  const [day, setDay] = useState(today);
  const [wake, setWake] = useState(0);
  const [memo, setMemo] = useState("");
  const [memoCategory, setMemoCategory] = useState<MemoryCategory>("preference");
  const [memoScope, setMemoScope] = useState<MemoryScope>("private");
  const [memoSensitive, setMemoSensitive] = useState(false);
  const [memoPurpose, setMemoPurpose] = useState("");
  const [memorySearch, setMemorySearch] = useState("");
  const [integrationBusy, setIntegrationBusy] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState("");
  const [weatherSummary, setWeatherSummary] = useState("");
  const [weatherCity, setWeatherCity] = useState(d.settings.manualWeatherCity || "");
  const [managerCycle, setManagerCycle] = useState<ManagerCycle>(() => runAssistantManagers(d));
  const [autonomyBootstrapReady, setAutonomyBootstrapReady] = useState(false);
  const [permissionRequest, setPermissionRequest] = useState<{ permission: PermissionName; source: "startup" | "settings" | "voice" | "weather" } | null>(null);
  const [permissionRequestBusy, setPermissionRequestBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [supportedVoices, setSupportedVoices] = useState<CompanionVoice[]>([]);
  const [supportedVoiceLanguages, setSupportedVoiceLanguages] = useState<string[]>([]);
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const [speakingText, setSpeakingText] = useState("");
  const speakingTextRef = useRef("");
  const [voicePaused, setVoicePaused] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [speechPosition, setSpeechPosition] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceInputLevel, setVoiceInputLevel] = useState(0);
  const [voiceOutputLevel, setVoiceOutputLevel] = useState(0);
  const [voiceAudioCapabilities, setVoiceAudioCapabilities] = useState<VoiceAudioCapabilities | null>(null);
  const [ephemeralChats, setEphemeralChats] = useState<Array<{ id: string; role: "user" | "assistant"; content: string; conversationId: string; createdAt: string; actions?: Action[]; agent?: string }>>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const voiceStopRef = useRef<(() => void) | null>(null);
  const speechPlaybackTokenRef = useRef(0);
  const startupGreetingStartedRef = useRef(false);
  const welcomeSpeechPromiseRef = useRef<Promise<void> | null>(null);
  const autoVoiceAttemptedRef = useRef(false);
  const startupPermissionFlowRef = useRef(false);
  const startupMicrophoneGrantedRef = useRef(false);
  const startupMicrophoneAutoStartRef = useRef(false);
  const startupSpecialPermissionAwaitingRef = useRef(false);
  const startupPermissionQueueRef = useRef<Array<{ permission: PermissionName; source: "startup" }>>([]);
  const voiceActiveRef = useRef(false);
  const voicePauseRequestedRef = useRef(false);
  const voiceLanguageRef = useRef("en-IN");
  const busyRef = useRef(false);
  const voiceQueueRef = useRef<string[]>([]);
  const voiceSendRef = useRef<(text: string, language: string) => void>(() => {});
  const setVoiceActive = (active: boolean) => { voiceActiveRef.current = active; setListening(active); if (active) { setVoicePaused(false); setVoiceError(""); } if (!active) { setSpeaking(false); setLiveTranscript(""); setVoiceInputLevel(0); setVoiceOutputLevel(0); } };
  const intelligence = buildPersonalIntelligence(d);
  const proactiveDashboard = buildProactiveDashboard(d);
  const activeNavPage = page === "life" || page === "insights" ? "home" : page;
  const pageTitle = page === "home" ? "AI Companion" : page === "intelligence" ? "Central Brain" : page === "agents" ? "Managers & Agents" : page === "life" ? "Personal workspace" : page === "insights" ? "Progress & insights" : "Settings";
  const companionOrbState = voiceError && !listening ? "error" : voicePaused && !listening ? "paused" : speaking ? "responding" : busy ? "thinking" : listening ? "listening" : "idle";
  const companionOrbLabel = voiceError && !listening ? "Voice needs attention" : voicePaused && !listening ? "Voice paused · tap to resume" : speaking ? "Responding" : busy ? "Thinking through your request" : listening ? "Listening for your voice" : "Ready when you are";
  const companionOrbLevel = speaking ? (voiceOutputLevel || outputActivityFromSpeechProgress(speechPosition, speakingText.length)) : listening ? voiceInputLevel : busy ? 0.42 : voicePaused ? 0.08 : 0.16;
  const dailyBrief = proactiveDashboard.brief;
  const activeConversationId = d.settings.activeConversationId || d.conversations?.[0]?.id || "main-conversation";
  const activeChats = [...d.chats.filter(message => (message.conversationId || "legacy-conversation") === activeConversationId), ...ephemeralChats.filter(message => message.conversationId === activeConversationId)].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const orderedConversations = [...(d.conversations || [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const savedOpportunityIds = d.savedOpportunityIds || [];
  const savedOpportunities = (d.autonomyAlerts || []).filter(alert => savedOpportunityIds.includes(alert.id));
  const opportunityCandidates = (d.autonomyAlerts || []).filter(alert => /opportunit|volunteer|summit|conference|fellowship|forum|youth programme|youth program/i.test(`${alert.kind} ${alert.title}`));

  useEffect(() => {
    let active = true;
    const client = initAuth();
    if (!client) {
      setAuthSession(null);
      setAuthReady(true);
      setData(current => current.settings.online ? { ...current, settings: { ...current.settings, online: false } } : current);
      return () => { active = false; };
    }
    const stop = subscribeToAuthChanges(session => {
      if (!active) return;
      setAuthSession(session);
      setAuthReady(true);
      if (!session) setData(current => current.settings.online ? { ...current, settings: { ...current.settings, online: false } } : current);
    });
    getAuthSession().then(session => {
      if (!active) return;
      setAuthSession(session);
      setAuthReady(true);
      if (!session) setData(current => current.settings.online ? { ...current, settings: { ...current.settings, online: false } } : current);
    }).catch(error => {
      if (!active) return;
      setAuthError(error instanceof Error ? error.message : "Unable to restore the account session.");
      setAuthSession(null);
      setAuthReady(true);
      setData(current => ({ ...current, settings: { ...current.settings, online: false } }));
    });
    return () => { active = false; stop(); };
  }, []);
  useEffect(() => save(d), [d]);
  useEffect(() => {
    const cycle = runAssistantManagers(d);
    setManagerCycle(cycle);
  }, [d]);
  useEffect(() => () => { voiceActiveRef.current = false; voiceQueueRef.current = []; voiceStopRef.current?.(); voiceStopRef.current = null; stopNativeVoiceSession().catch(() => {}); TextToSpeech.stop().catch(() => {}); }, []);
  const refreshCompanionVoices = async () => {
    try {
      const catalog = await discoverCompanionVoices();
      setSupportedVoices(catalog.voices);
      setSupportedVoiceLanguages(catalog.languages);
      if (!catalog.voices.length) setToast("No system text-to-speech voices were found. Install a voice pack in Android settings, then refresh.");
      else setToast(`${catalog.voices.length} installed voice(s) discovered.`);
    } catch {
      setSupportedVoices([]);
      setSupportedVoiceLanguages([]);
      setToast("The device text-to-speech service could not list its installed voices.");
    }
  };
  useEffect(() => {
    let active = true;
    discoverCompanionVoices().then(catalog => {
      if (!active) return;
      setSupportedVoices(catalog.voices);
      setSupportedVoiceLanguages(catalog.languages);
    }).catch(() => { if (active) { setSupportedVoices([]); setSupportedVoiceLanguages([]); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    getVoiceAudioCapabilities().then(capabilities => { if (active) setVoiceAudioCapabilities(capabilities); }).catch(() => { if (active) setVoiceAudioCapabilities(null); });
    return () => { active = false; };
  }, []);
  const refreshVoiceAudioCapabilities = async () => {
    try { setVoiceAudioCapabilities(await getVoiceAudioCapabilities()); }
    catch { setToast("Audio-processing information could not be refreshed."); }
  };
  useEffect(() => {
    let handle: { remove: () => Promise<void> } | null = null;
    let active = true;
    TextToSpeech.addListener("onRangeStart", event => {
      if (!active) return;
      const position = Math.max(0, event.end || event.start || 0);
      setSpeechPosition(position);
      const progressLevel = outputActivityFromSpeechProgress(position, speakingTextRef.current.length);
      const rangePulse = Math.min(0.16, Math.max(0, (event.end || 0) - (event.start || 0)) / 80);
      setVoiceOutputLevel(Math.min(1, progressLevel + rangePulse));
    }).then(value => { if (active) handle = value; else void value.remove(); }).catch(() => {});
    return () => { active = false; if (handle) void handle.remove(); };
  }, []);
  useEffect(() => {
    if (!showHistory) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setShowHistory(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showHistory]);
  // An unfinished form survives the auto-lock.
  const [draftRead, setDraftRead] = useState(false);
  useEffect(() => {
    secureStore.getItem("draft").then(saved => {
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft.modal in FORMS) { setForm(draft.form); setModal(draft.modal); }
      }
    }).catch(() => {}).finally(() => setDraftRead(true));
  }, []);
  useEffect(() => {
    if (!draftRead) return;
    const job = modal ? secureStore.setItem("draft", JSON.stringify({ modal, form })) : secureStore.removeItem("draft");
    job.catch(() => {});
  }, [draftRead, modal, form]);
  useEffect(() => {
    // Refresh dates and reminders when the app comes back to the front, and after midnight.
    const onShow = () => {
      if (document.visibilityState === "visible") { setDay(today()); setWake(n => n + 1); }
      if (document.visibilityState === "hidden" && shouldStopVoiceOnBackground(voiceActiveRef.current, d.settings.voiceContinueWhenBackground === true)) {
        voiceQueueRef.current = [];
        voiceStopRef.current?.(); voiceStopRef.current = null;
        void stopNativeVoiceSession().catch(() => {});
        void TextToSpeech.stop().catch(() => {});
        setVoiceActive(false);
        setToast("Voice session stopped because Life-OS moved to the background. Enable background continuation in Settings to keep it active with the ongoing notification.");
      }
    };
    document.addEventListener("visibilitychange", onShow);
    const timer = setInterval(() => setDay(today()), 60000);
    return () => { document.removeEventListener("visibilitychange", onShow); clearInterval(timer); };
  }, [d.settings.voiceContinueWhenBackground]);
  useEffect(() => {
    syncReminders(d).then(problem => { if (problem) setToast(problem); });
  }, [d.tasks, d.medications, d.settings.notifications, d.settings.session, d.settings.proactiveEnabled, d.settings.morningTime, d.settings.eveningTime, d.settings.weeklyDay, d.settings.weeklyTime, d.opportunityReminders, day, wake]);
  useEffect(() => {
    scheduleNativeBackgroundMaintenance().catch(error => setToast("Background maintenance could not be scheduled: " + String(error)));
  }, []);
  // Load only the opt-in research settings and public-source alert inbox on launch.
  // This lets Home's welcome briefing include background findings without opening Intelligence.
  useEffect(() => {
    let cancelled = false;
    setAutonomyBootstrapReady(false);
    if (!autonomyServiceActive || !authSession?.access_token) {
      setAutonomyBootstrapReady(true);
      return () => { cancelled = true; };
    }
    // Give the signed-in user's opt-in public alert inbox a short head start so
    // the first welcome can include it, without holding the opening screen online.
    const timeout = window.setTimeout(() => { if (!cancelled) setAutonomyBootstrapReady(true); }, 3500);
    (async () => {
      try {
        const remote = await getAutonomyPreferences(authSession.access_token);
        if (cancelled) return;
        setData(current => ({ ...current, autonomyPreferences: remote }));
        if (remote.enabled) {
          const alerts = await getAutonomyAlerts(authSession.access_token);
          if (!cancelled && alerts.length) {
            setData(current => {
              const merged = new Map((current.autonomyAlerts || []).map(item => [item.id, item] as const));
              alerts.forEach(item => merged.set(item.id, item));
              return { ...current, autonomyAlerts: Array.from(merged.values()).sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,100) };
            });
          }
        }
      } catch { /* The local assistant remains available while the server is unreachable. */ }
      finally { window.clearTimeout(timeout); if (!cancelled) setAutonomyBootstrapReady(true); }
    })();
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [autonomyServiceActive, authSession?.access_token]);

  // Android background sync receives a short-scope, read-only alert token only.
  // No local tasks, medication data, family details, journals or account refresh token are uploaded.
  useEffect(() => {
    let cancelled = false;
    const configure = async () => {
      if (!isNativeAndroid()) return;
      if (!autonomyServiceActive || !authSession?.access_token || !d.autonomyPreferences?.enabled) {
        await stopNativeAutonomySync().catch(() => {});
        return;
      }
      const workerUrl = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "") || "";
      if (!workerUrl) return;
      try {
        const monitorToken = await getAutonomyDeviceToken(authSession.access_token);
        if (cancelled) return;
        await configureNativeAutonomySync({ workerUrl, monitorToken });
      } catch (error) {
        if (!cancelled) setToast("Background intelligence sync is not ready: " + (error instanceof Error ? error.message : "Check the server and D1 setup."));
      }
    };
    void configure();
    return () => { cancelled = true; };
  }, [autonomyServiceActive, authSession?.access_token, d.autonomyPreferences?.enabled]);
  useEffect(() => {
    const online = () => setToast("Network connection restored.");
    const offline = () => setToast("You are offline. Local features and saved data remain available.");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => { window.removeEventListener("online", online); window.removeEventListener("offline", offline); };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const x = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(x);
  }, [toast]);

  const patch = (x: Partial<Data>) => setData(a => ({ ...a, ...x }));
  const settings = (x: Partial<Data["settings"]>) => setData(a => ({ ...a, settings: { ...a.settings, ...x } }));
  const createConversation = () => {
    if (busyRef.current) { setToast("Wait until the current reply is complete before starting a new conversation."); return; }
    const id = uid();
    const now = new Date().toISOString();
    setData(current => {
      const conversations = [{ id, title: "New conversation", createdAt: now, updatedAt: now }, ...(current.conversations || [])].slice(0, 60);
      const retainedIds = new Set(conversations.map(item => item.id));
      return {
        ...current,
        conversations,
        chats: current.chats.filter(message => !message.conversationId || retainedIds.has(message.conversationId)),
        settings: { ...current.settings, activeConversationId: id },
      };
    });
    setShowHistory(false);
    setQ("");
  };
  const resumeConversation = (id: string) => {
    settings({ activeConversationId: id });
    setShowHistory(false);
    setQ("");
  };
  const deleteConversation = (id: string) => {
    if (!confirm("Delete this conversation and its messages from this device?")) return;
    setData(current => {
      const conversations = (current.conversations || []).filter(item => item.id !== id);
      const nextActive = current.settings.activeConversationId === id ? conversations[0]?.id : current.settings.activeConversationId;
      return {
        ...current,
        conversations,
        chats: current.chats.filter(message => (message.conversationId || "legacy-conversation") !== id),
        settings: { ...current.settings, activeConversationId: nextActive },
      };
    });
  };
  const clearActiveConversation = () => {
    if (!confirm("Clear only this conversation? Other saved conversations will remain.")) return;
    setData(current => ({
      ...current,
      chats: current.chats.filter(message => (message.conversationId || "legacy-conversation") !== activeConversationId),
      conversations: (current.conversations || []).map(item => item.id === activeConversationId ? { ...item, title: "New conversation", updatedAt: new Date().toISOString() } : item),
    }));
  };
  const assignCompanionVoice = (gender: "male" | "female", voiceId: string) => {
    const language = d.settings.voiceOutputLanguage || "en";
    settings({ voiceProfiles: setVoiceProfile(d.settings.voiceProfiles, language, gender, voiceId) });
  };
  const saveOpportunity = (id: string) => {
    const saved = new Set<string>(d.savedOpportunityIds || []);
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    patch({ savedOpportunityIds: Array.from(saved) });
  };
  const toggleOpportunityReminder = (item: AutonomyAlert) => {
    const current = d.opportunityReminders || [];
    const existing = current.find(reminder => reminder.opportunityId === item.id);
    if (existing) {
      void LocalNotifications.cancel({ notifications: [{ id: existing.notificationId }] }).catch(() => {});
      patch({ opportunityReminders: current.filter(reminder => reminder.opportunityId !== item.id) });
      setToast("The local application-deadline reminder was removed.");
      return;
    }
    const deadline = item.applicationDeadline || item.details?.applicationDeadline || undefined;
    const reminderAt = opportunityReminderTime(deadline);
    if (!deadline || !reminderAt) {
      setToast("A future application deadline has not been confirmed on the source, so a reminder cannot be scheduled.");
      return;
    }
    const notificationId = reminderId("opportunity:" + item.id);
    patch({ opportunityReminders: [...current, { id: `opportunity:${item.id}`, opportunityId: item.id, title: item.title, deadline, reminderAt: reminderAt.toISOString(), notificationId }] });
    setToast(d.settings.notifications ? "Application-deadline reminder saved on this device." : "Reminder saved. Enable notifications in Settings to schedule its delivery.");
  };
  const refreshGlobalOpportunities = async () => {
    const token = authSession?.access_token;
    if (!token || !autonomyServiceActive) {
      setToast("Sign in and configure the Life-OS research service before scanning official opportunity sources.");
      return;
    }
    if (!d.autonomyPreferences?.enabled) {
      setToast("Enable Background Opportunity Discovery in Managers & Agents before running a research scan.");
      setPage("agents");
      return;
    }
    setOpportunityRefreshing(true);
    try {
      const result = await runAutonomyNow(token);
      const alerts = await getAutonomyAlerts(token);
      setData(current => {
        const merged = new Map((current.autonomyAlerts || []).map(item => [item.id, item] as const));
        alerts.forEach(item => merged.set(item.id, { ...merged.get(item.id), ...item }));
        return { ...current, autonomyAlerts: Array.from(merged.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200) };
      });
      setToast(`${result.message} ${result.newFindings} updated or new finding(s) saved.`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The official-source opportunity scan could not be completed.");
    } finally {
      setOpportunityRefreshing(false);
    }
  };
  const stopSpeechOutput = async () => {
    speechPlaybackTokenRef.current += 1;
    await TextToSpeech.stop().catch(() => {});
    setSpeaking(false);
    setPreviewingVoice(false);
    setSpeechPosition(0);
    setVoiceOutputLevel(0);
    window.setTimeout(() => {
      if (voiceActiveRef.current && !busyRef.current) {
        const next = voiceQueueRef.current.shift();
        if (next) voiceSendRef.current(next, voiceLanguageRef.current);
      }
    }, 0);
  };
  const speakText = async (text: string) => {
    const token = ++speechPlaybackTokenRef.current;
    setSpeakingText(text);
    speakingTextRef.current = text;
    setSpeechPosition(0);
    setVoiceOutputLevel(0.42);
    setSpeaking(true);
    try {
      // Voice discovery may still be running during the first welcome. Resolve it
      // before choosing a saved male/female profile so the first line uses that voice.
      let availableVoices = supportedVoices;
      if (!availableVoices.length) {
        const catalog = await discoverCompanionVoices();
        availableVoices = catalog.voices;
        setSupportedVoices(catalog.voices);
        setSupportedVoiceLanguages(catalog.languages);
      }
      if (token !== speechPlaybackTokenRef.current) return;
      const preferredLanguage = d.settings.voiceOutputLanguage || "en";
      const outputLanguage = resolveOutputLanguage(
        availableVoices,
        preferredLanguage,
        resolveSpeechLanguage(d.settings.profile.language, navigator.language),
      );
      const voice = selectedVoiceIndex(availableVoices, d.settings, preferredLanguage);
      await TextToSpeech.speak({
        text,
        lang: outputLanguage,
        rate: d.settings.voiceRate ?? 1,
        pitch: d.settings.voicePitch ?? 1,
        volume: d.settings.voiceVolume ?? 1,
        ...(voice !== undefined ? { voice } : {}),
      });
      if (token === speechPlaybackTokenRef.current) { setSpeechPosition(text.length); setVoiceOutputLevel(0.18); }
    } catch {
      if (token === speechPlaybackTokenRef.current) setToast("Voice playback is unavailable. Check the installed TTS engine and language pack.");
    } finally {
      if (token === speechPlaybackTokenRef.current) {
        setSpeaking(false); setVoiceOutputLevel(0);
        if (voiceActiveRef.current && !busyRef.current) {
          const next = voiceQueueRef.current.shift();
          if (next) window.setTimeout(() => voiceSendRef.current(next, voiceLanguageRef.current), 0);
        }
      }
    }
  };
  const previewCompanionVoice = async (voice: CompanionVoice) => {
    const token = ++speechPlaybackTokenRef.current;
    setSpeakingText("This is a preview of your selected Life-OS Companion voice.");
    setSpeechPosition(0);
    setVoiceOutputLevel(0.42);
    setSpeaking(true);
    setPreviewingVoice(true);
    try {
      await TextToSpeech.speak({
        text: "Hello. I'm your Life-OS Companion. How can I help you today?",
        lang: voice.lang,
        rate: d.settings.voiceRate ?? 1,
        pitch: d.settings.voicePitch ?? 1,
        volume: d.settings.voiceVolume ?? 1,
        voice: voice.index,
      });
    } catch {
      if (token === speechPlaybackTokenRef.current) setToast("This voice preview could not be played by the current TTS engine.");
    } finally {
      if (token === speechPlaybackTokenRef.current) { setSpeaking(false); setPreviewingVoice(false); setVoiceOutputLevel(0); }
    }
  };
  const installSystemVoices = async () => {
    if (!isNativeAndroid()) { setToast("Voice-pack installation is managed by your device or browser speech settings."); return; }
    try { await TextToSpeech.openInstall(); setToast("Android voice-data settings opened. Install a voice pack, return to Life-OS and refresh voices."); }
    catch { setToast("Android could not open voice-data installation. Open Settings → Text-to-speech output manually."); }
  };
  const update = (list: ListKey, id: string, changes: any) => setData(a => ({ ...a, [list]: (a[list] as any[]).map(r => (r.id === id ? { ...r, ...changes } : r)) }));
  const remove = (list: ListKey, id: string) => {
    if (confirm("Delete this entry?")) setData(a => ({ ...a, [list]: (a[list] as any[]).filter(r => r.id !== id) }));
  };

  const open = (kind: Kind, preset: any = {}) => { setForm({ ...defaults(kind), ...preset }); setModal(kind); };
  const close = () => { setModal(""); setForm({}); };
  const saveForm = () => {
    if (!modal) return;
    const { list, fields } = FORMS[modal];
    const missing = fields.find(f => f.required && !String(form[f.k] ?? "").trim());
    if (missing) { setToast(`Please fill in: ${missing.label}`); return; }
    const record = { ...form };
    for (const f of fields) if (f.type === "number" && record[f.k] !== undefined && record[f.k] !== "") record[f.k] = Number(record[f.k]);
    if (record.id) update(list, record.id, record);
    else {
      record.id = uid();
      if (modal === "task" || modal === "study") record.done = false;
      if (modal === "goal") record.progress = 0;
      if (modal === "med") { record.takenAt = null; record.takenLog = []; record.createdOn = today(); }
      if (modal === "habit") { record.history = []; record.createdOn = today(); }
      if (modal === "journal") record.category = "personal";
      if (modal === "skincare" || modal === "relationship") record.category = modal;
      setData(a => ({ ...a, [list]: [record, ...(a[list] as any[])] }));
    }
    close();
  };

  const run = (ids?: AgentId[]) => {
    const runs = runAll(d, ids);
    const reviewed = new Set(runs.map(r => r.agentId));
    const findings = [...runs.flatMap(r => r.findings), ...d.findings.filter(f => !reviewed.has(f.agentId))].sort(byPriority);
    patch({ runs: [...runs, ...d.runs].slice(0, 100), findings });
    setToast(runs.length === 1 ? `Review done: ${runs[0].summary}.` : `${runs.length} agent reviews completed.`);
  };

  const send = async (preset?: string, options: { agent?: AgentId; deep?: boolean; transient?: boolean } = {}) => {
    const msg = (preset ?? q).trim();
    if (!msg || busyRef.current) return;
    const messageShare = onlineActive ? ["online-chat", ...sharedGroups(d, options.agent)] : [];
    const startedAt = Date.now();
    const brainPlan = planCentralRequest(d, msg, sharedGroups(d, options.agent), options.agent);
    let brainStatus: "completed" | "fallback" | "failed" = onlineActive && authSession ? "completed" : "fallback";
    let brainErrorCode: string | undefined = onlineActive && authSession ? undefined : "LOCAL_MODE";
    // The Central Brain receives a fresh read-only manager cycle before handling the conversation.
    const currentManagerCycle = brainPlan.selectedAgents.length
      ? runAssistantManagers(d, new Date(), brainPlan.selectedAgents, brainPlan.permittedGroups)
      : undefined;
    const conversationId = d.settings.activeConversationId || d.conversations?.[0]?.id || uid();
    const sentAt = new Date().toISOString();
    const userMessage = { id: uid(), role: "user" as const, content: msg, shared: messageShare, conversationId, createdAt: sentAt };
    if (options.transient) {
      setEphemeralChats(current => [...current, userMessage].slice(-80));
      // Persist only the active thread identifier, never the spoken text itself.
      setData(current => ({ ...current, settings: { ...current.settings, activeConversationId: conversationId } }));
    } else {
      setData(a => {
        const conversations = [...(a.conversations || [])];
        const sessionIndex = conversations.findIndex(item => item.id === conversationId);
        const existing = sessionIndex >= 0 ? conversations[sessionIndex] : null;
        const title = existing && existing.title !== "New conversation" ? existing.title : msg.replace(/\s+/g, " ").slice(0, 56);
        const session = existing
          ? { ...existing, title, updatedAt: sentAt }
          : { id: conversationId, title, createdAt: sentAt, updatedAt: sentAt };
        if (sessionIndex >= 0) conversations[sessionIndex] = session; else conversations.unshift(session);
        const retainedConversations = conversations.slice(0, 60);
        const retainedIds = new Set(retainedConversations.map(item => item.id));
        const retainedChats = [...a.chats, userMessage]
          .filter(message => !message.conversationId || retainedIds.has(message.conversationId)).slice(-500);
        return {
          ...a,
          conversations: retainedConversations,
          settings: { ...a.settings, activeConversationId: conversationId },
          chats: retainedChats,
        };
      });
    }
    if (!preset) setQ("");
    setPage("home");
    busyRef.current = true;
    setBusy(true);
    let reply = "";
    let suggestions: Action[] = [];
    let assistantShare: Array<string> = [];
    try {
      if (onlineActive && authSession) {
        const autonomousFindings = (d.autonomyAlerts || []).slice(0, 8).map(item => ({
          manager: item.manager, kind: item.kind, title: item.title, summary: item.summary,
          source: item.url, publisher: item.publisher, publishedAt: item.publishedAt,
          updatedAt: item.updatedAt, retrievedAt: item.retrievedAt, centralCheckedAt: item.centralCheckedAt, eventDate: item.eventDate, applicationDeadline: item.applicationDeadline,
          managerStatus: item.managerStatus, centralStatus: item.centralStatus,
          limitations: (item.limitations || []).slice(0, 6),
        }));
        // With transcript saving disabled, keep continuity in the current JS session only.
        // The ephemeral turns are never written into the encrypted app data store.
        const requestData = options.transient
          ? { ...d, chats: [...d.chats, ...ephemeralChats.filter(message => message.conversationId === conversationId), userMessage] }
          : d;
        const result = await askOnline(requestData, authSession.access_token, msg, { ...options, brainPlan, managerCycle: currentManagerCycle, autonomyAlerts: autonomousFindings });
        reply = result.text;
        suggestions = result.actions;
        assistantShare = messageShare;
      } else {
        suggestions = extract(msg);
        const wantsCoordination = brainPlan.intent.crossDomain;
        const wantsProactivePlan = brainPlan.intent.kind === "planning" || /tomorrow|next seven days|next 7 days|schedule conflict|workload risk/i.test(msg);
        if (suggestions.length) reply = "I picked out these details. Add the correct ones and the agent will report back.";
        else if (wantsCoordination) {
          const plan = coordinateAgents(d, msg, brainPlan.permittedGroups, brainPlan.selectedAgents);
          const proposals = plan.proposals.map(p => `• ${p.agentName} (${p.priority}): ${p.recommendation}\n  Why: ${p.rationale}`).join("\n");
          const conflicts = plan.conflicts.map(c => `• ${c.description} Resolution: ${c.resolution}`).join("\n") || "• No cross-domain conflicts detected.";
          reply = `Central Brain collaboration review\n\n${plan.summary}\n\nSpecialist proposals\n${proposals || "• No proposals from the currently permitted records."}\n\nConflicts\n${conflicts}\n\nGovernance\n${plan.governance.map(x => `• ${x}`).join("\n")}\n\nThese are recommendations only. No agent contacted another agent and no records were changed.`;
        } else if (/orchestrat|prioriti[sz]e|central brain plan|make my plan|plan my day|plan my week/i.test(msg)) {
          const plan = buildCentralOrchestration(d, msg, brainPlan.permittedGroups, undefined, 8, brainPlan.selectedAgents);
          const chosen = plan.selected.map((x, i) => `${i + 1}. [${x.priority}] ${x.title} · ${x.date}${x.time ? ` ${x.time}` : ""}\n   ${x.reason}`).join("\n");
          const deferred = plan.deferred.map(x => `• ${x.title} · ${x.date}`).join("\n") || "• None";
          reply = `Central Brain coordinated plan\n\n${plan.summary}\n\nPriority review\n${chosen || "No permitted commitments found."}\n\nDeferred\n${deferred}\n\nConflicts\n${plan.conflicts.map(x => `• ${x}`).join("\n") || "• No conflicts detected."}\n\nSafeguards\n${plan.safeguards.map(x => `• ${x}`).join("\n")}\n\nThis is a review plan only. Nothing was changed.`;
        } else if (wantsProactivePlan) {
          const brief = buildProactiveBrief(d);
          const signals = brief.signals.length ? brief.signals.map(x => `• ${x.title}: ${x.detail}`).join("\n") : "• No urgent conflicts were found in the records available.";
          const steps = brief.tomorrow.suggestions.length ? brief.tomorrow.suggestions.map(x => `• ${x}`).join("\n") : "• No dated tasks or study deadlines are recorded for tomorrow.";
          reply = `Proactive planning review\n\n${brief.summary}\n\nSignals\n${signals}\n\nTomorrow\n${brief.tomorrow.openTasks} open tasks · ${brief.tomorrow.studyDeadlines} study deadlines\n${steps}\n\nI have not changed your records. This is a local rules-based planning aid; check the dates and adjust anything that no longer applies.`;
        } else {
          reply = brainReply(msg, d);
          if (currentManagerCycle && /\b(today|tomorrow|upcoming|pending|updates?|briefing|what should i know|anything important|my responsibilities|my commitments)\b/i.test(msg)) {
            reply += `\n\n${buildManagerReviewSummary(currentManagerCycle)}`;
          }
        }
      }
    } catch (e) {
      brainStatus = "fallback";
      brainErrorCode = e instanceof Error ? e.name : "ONLINE_REQUEST_FAILED";
      reply = `Online request unavailable (${e instanceof Error ? e.message : e}).\n\nLocal assistant response:\n${brainReply(msg, d)}`;
    }
    if (options.transient && suggestions.length) {
      reply = "I identified a possible change, but voice transcript saving is turned off, so I have not created a saved approval card. Type this request or enable voice transcript saving to review and approve changes to your records.";
      suggestions = [];
    }
    const agentName = AGENTS.find(a => a.id === options.agent)?.name;
    const completedAt = new Date().toISOString();
    const assistantMessage = { id: uid(), role: "assistant" as const, content: reply, agent: agentName, actions: suggestions, shared: assistantShare, conversationId, createdAt: completedAt };
    setData(a => ({
      ...a,
      conversations: options.transient ? (a.conversations || []) : (a.conversations || []).map(item => item.id === conversationId ? { ...item, updatedAt: completedAt } : item),
      brainRuns: [createBrainRunRecord(brainPlan, brainStatus, startedAt, new Date(), brainErrorCode), ...(a.brainRuns || [])].slice(0, 100),
      chats: options.transient ? a.chats : [...a.chats, assistantMessage].slice(-500),
    }));
    if (options.transient) setEphemeralChats(current => [...current, assistantMessage].slice(-80));
    if (voiceActiveRef.current) {
      void speakText(reply);
    }
    busyRef.current = false;
    setBusy(false);
  };

  useEffect(() => {
    let handle: { remove: () => Promise<void> } | null = null;
    let alive = true;
    LocalNotifications.addListener("localNotificationActionPerformed", event => {
      const extra = event.notification.extra || {};
      if (extra.kind === "task" || extra.kind === "timer") {
        setPage("life"); setLifeGroup("plan"); setLifeView("planner");
        if (extra.taskId) setToast("Opening the task planner for your reminder.");
        return;
      }
      if (extra.kind === "medication" || extra.kind === "refill") {
        setPage("life"); setLifeGroup("wellbeing"); setLifeView("health");
        setToast("Opening Health for your medication reminder.");
        return;
      }
      const kind = extra.proactiveKind as ProactiveKind | undefined;
      if (!kind || !["morning", "evening", "weekly"].includes(kind)) return;
      const prompt = buildProactiveConversation(d, kind);
      const label = kind === "morning" ? "Morning check-in" : kind === "evening" ? "Evening review" : "Weekly review";
      setData(current => ({ ...current, proactiveHistory: [{ id: uid(), kind, label, status: "opened", createdAt: new Date().toISOString() }, ...(current.proactiveHistory || [])].slice(0, 100) }));
      setPage("home");
      setTimeout(() => { if (alive) void send(prompt); }, 150);
    }).then(value => { if (alive) handle = value; else void value.remove(); }).catch(() => {});
    return () => { alive = false; if (handle) void handle.remove(); };
  }, [d, send]);

  const startProactive = (kind: ProactiveKind) => {
    const prompt = buildProactiveConversation(d, kind);
    const label = kind === "morning" ? "Morning check-in" : kind === "evening" ? "Evening review" : "Weekly review";
    setData(current => ({ ...current, proactiveHistory: [{ id: uid(), kind, label, status: "started", createdAt: new Date().toISOString() }, ...(current.proactiveHistory || [])].slice(0, 100) }));
    void send(prompt);
  };

  // Nothing the AI suggests is saved until it is approved here.
  const decide = (chatId: string, action: Action, approve: boolean) => setData(a => {
    const chat = a.chats.find(c => c.id === chatId);
    if (chat?.actions?.find((x: Action) => x.id === action.id)?.status !== undefined) return a;
    const chats = a.chats.map(c => c.id === chatId ? { ...c, actions: c.actions.map((x: Action) => x.id === action.id ? { ...x, status: approve ? "added" : "skipped" } : x) } : c);
    if (!approve) return { ...a, chats };
    if (action.type === "memory") return { ...a, chats, memory: [{ id: uid(), text: action.text, category: "other", scope: "private", createdAt: new Date().toISOString(), origin: "assistant_suggested", certainty: "needs_confirmation", sensitive: false, allowRemoteUse: false }, ...a.memory] };
    if (action.type === "record") {
      const next = { ...a, chats, [action.list]: [{ id: uid(), ...action.data }, ...a[action.list]] };
      const found = runAll(next, [action.agent]).flatMap(r => r.findings).map(f => `${f.title}: ${f.detail}`).join("\n");
      const name = AGENTS.find(x => x.id === action.agent)?.name;
      return { ...next, chats: [...chats, { id: uid(), role: "assistant", agent: name, conversationId: chat?.conversationId || a.settings.activeConversationId || "legacy-conversation", createdAt: new Date().toISOString(), content: `Saved. ${found || "Nothing needs attention."}` }].slice(-500) };
    }
    const { title, due, time, priority, repeat } = action;
    return { ...a, chats, tasks: [{ id: uid(), title, due, time, priority, repeat, area: "Personal", done: false, remind: true }, ...a.tasks] };
  });

  const submitAccount = async () => {
    setAuthBusy(true); setAuthError(""); setAuthMessage("");
    try {
      const session = authMode === "signup"
        ? await signUpWithEmail(authEmail, authPassword)
        : await signInWithEmail(authEmail, authPassword);
      if (session) {
        setAuthSession(session); setAuthPassword(""); setAuthMessage(authMode === "signup" ? "Account created and signed in." : "Signed in successfully.");
      } else {
        setAuthPassword("");
        setAuthMessage("Check your email to confirm the account, then sign in here.");
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Account request failed.");
    } finally { setAuthBusy(false); }
  };
  const leaveAccount = async () => {
    setAuthBusy(true); setAuthError(""); setAuthMessage("");
    try {
      if (authSession?.access_token && d.autonomyPreferences?.enabled) {
        await saveAutonomyPreferences(authSession.access_token, { ...d.autonomyPreferences, enabled: false }).catch(() => {});
      }
      await stopNativeAutonomySync().catch(() => {});
      await signOutAccount();
      setAuthSession(null);
      settings({ online: false });
      setAuthPassword("");
      setAuthMessage("Signed out. Local Life-OS remains available.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-out failed.");
    } finally { setAuthBusy(false); }
  };
  const applyWeather = (weather: Awaited<ReturnType<typeof getWeather>>) => {
    const summary = `${weather.temperature}°C · feels like ${weather.apparentTemperature}°C · wind ${weather.windSpeed} km/h`;
    setWeatherSummary(summary);
    settings({ sky: summary, weatherUpdatedAt: weather.updatedAt, manualWeatherCity: weather.location === "Current location" ? d.settings.manualWeatherCity : weather.location });
    setIntegrationStatus(`Weather updated for ${weather.location}. Retrieved ${new Date(weather.updatedAt).toLocaleString()}.`);
  };
  const runCurrentWeather = async () => {
    setIntegrationBusy(true); setIntegrationStatus("Location permission is available. Retrieving current weather…");
    try { applyWeather(await getWeather()); }
    catch (error) { setIntegrationStatus(error instanceof Error ? error.message : String(error)); }
    finally { setIntegrationBusy(false); }
  };
  const checkWeather = async () => {
    setIntegrationBusy(true); setIntegrationStatus("Checking Android location permission…");
    try {
      const current = await getPermissionStatus("location");
      if (current.status === "granted") { await runCurrentWeather(); return; }
      if (current.status === "permanently-denied" || current.canAskAgain === false) {
        throw new Error("Location access is blocked in Android Settings. Open Settings → Permissions & External Access, or use city weather below without location access.");
      }
      setPermissionRequest({ permission: "location", source: "weather" });
      setIntegrationStatus("Life-OS needs your location only to identify the local forecast. You can cancel and enter a city instead.");
    } catch (error) { setIntegrationStatus(error instanceof Error ? error.message : String(error)); }
    finally { setIntegrationBusy(false); }
  };
  const checkCityWeather = async () => {
    const city = weatherCity.trim();
    if (!city) { setIntegrationStatus("Enter a city name. This does not require location permission."); return; }
    setIntegrationBusy(true); setIntegrationStatus(`Checking weather for ${city}…`);
    try { applyWeather(await getWeatherForCity(city)); settings({ manualWeatherCity: city }); }
    catch (error) { setIntegrationStatus(error instanceof Error ? error.message : String(error)); }
    finally { setIntegrationBusy(false); }
  };
  voiceSendRef.current = (text, language) => {
    voiceLanguageRef.current = language;
    if (busyRef.current || speaking) { voiceQueueRef.current.push(text); return; }
    // Navigation phrases are handled locally; other speech is sent to Central Brain.
    const command = text.trim().toLowerCase();
    const destinations: Array<[RegExp, string, string]> = [
      [/^(open|go to|show) (home|dashboard|ai companion|companion|chat)$/, "home", "AI Companion"],
      [/^(open|go to|show) (planner|my life|tasks)$/, "life", "My Life"],
      [/^(open|go to|show) (settings)$/, "settings", "Settings"],
      [/^(open|go to|show) (central brain|intelligence)$/, "intelligence", "Central Brain"],
      [/^(open|go to|show) (insights|reports)$/, "insights", "Insights"],
    ];
    const destination = destinations.find(([pattern]) => pattern.test(command));
    if (destination) { setPage(destination[1]); setToast(`Opening ${destination[2]}.`); return; }
    void send(text, { transient: d.settings.saveVoiceTranscripts === false });
  };
  const activateVoice = async (allowPermissionPrompt: boolean) => {
    if (voiceActiveRef.current) return;
    voicePauseRequestedRef.current = false;
    setVoiceError("");
    try {
      let permission = await getPermissionStatus("microphone");
      if (permission.status !== "granted" && allowPermissionPrompt) permission = await requestPermission("microphone");
      if (permission.status !== "granted") {
        if (d.settings.voiceAutoStart) settings({ voiceAutoStart: false });
        setToast(permission.status === "permanently-denied" ? "Microphone permission is blocked. Open Settings → Permissions & External Access to enable it." : permission.explanation || "Allow microphone access to use voice conversation.");
        return;
      }
      // Do not let the recognizer hear and submit the assistant's spoken welcome.
      if (welcomeSpeechPromiseRef.current) await welcomeSpeechPromiseRef.current.catch(() => {});
      // The Android microphone foreground service is started only while the app is visible.
      await startNativeVoiceSession();
      const inputPreference = d.settings.voiceInputLanguage || "auto";
      voiceLanguageRef.current = inputPreference === "auto" ? resolveSpeechLanguage(d.settings.profile.language, navigator.language) : inputPreference;
      const inputLabel = inputPreference === "auto" ? "Auto detect" : ({ "en-IN": "English", "ml-IN": "Malayalam", "hi-IN": "Hindi", "ta-IN": "Tamil" } as Record<string, string>)[inputPreference] || inputPreference;
      setVoiceActive(true);
      setToast("Voice conversation is active. Speak naturally; you can interrupt the assistant at any time.");
      voiceStopRef.current = startVoiceSession({
        onText: (text, language) => { setLiveTranscript(""); voiceSendRef.current(text, language); },
        onPartialText: text => setLiveTranscript(text),
        onSpeechStart: () => { setVoiceInputLevel(0.72); if (voiceActiveRef.current) void stopSpeechOutput(); },
        onAudioLevel: level => setVoiceInputLevel(level),
        onLanguage: language => { voiceLanguageRef.current = language; },
        onError: message => {
          setVoiceError(message);
          setToast(message);
          if (/permission|unavailable|not installed|not available/i.test(message)) {
            setVoiceActive(false); setVoicePaused(true); voiceStopRef.current = null; stopNativeVoiceSession().catch(() => {});
          }
        },
        onEnd: () => {
          if (voicePauseRequestedRef.current) {
            voicePauseRequestedRef.current = false;
            voiceStopRef.current = null;
            return;
          }
          if (voiceActiveRef.current) { setVoiceActive(false); setVoicePaused(true); }
          voiceStopRef.current = null;
          stopNativeVoiceSession().catch(() => {});
        },
      }, inputLabel, d.settings.voiceSilenceMs ?? 1050);
    } catch (error) {
      setVoiceActive(false);
      setVoicePaused(true);
      setVoiceError(error instanceof Error ? error.message : "Voice conversation could not start.");
      setLiveTranscript("");
      setToast(error instanceof Error ? error.message : "Voice conversation could not start. Check microphone and speech-service permissions.");
      await stopNativeVoiceSession().catch(() => {});
    }
  };
  const toggleVoice = async () => {
    if (voiceActiveRef.current) {
      // Pause the conversation without leaving the recognizer or TTS running.
      voiceQueueRef.current = [];
      voicePauseRequestedRef.current = true;
      setVoiceActive(false);
      voiceStopRef.current?.(); voiceStopRef.current = null;
      await pauseNativeVoiceSession().catch(async () => { await stopNativeVoiceSession().catch(() => {}); });
      await stopSpeechOutput();
      setVoicePaused(true);
      setToast("Voice conversation paused. Tap Resume conversation when you're ready.");
      return;
    }
    const permission = await getPermissionStatus("microphone").catch(() => null);
    if (permission?.status === "granted") { await activateVoice(false); return; }
    if (permission?.status === "permanently-denied" || permission?.canAskAgain === false) {
      setVoiceError("Microphone access is blocked.");
      setToast("Microphone access is blocked. Open Settings → Permissions & External Access to enable it.");
      return;
    }
    setPermissionRequest({ permission: "microphone", source: "voice" });
  };
  const endVoiceConversation = async () => {
    voiceQueueRef.current = [];
    voicePauseRequestedRef.current = true;
    setVoiceActive(false);
    setVoicePaused(false);
    setVoiceError("");
    voiceStopRef.current?.(); voiceStopRef.current = null;
    await stopNativeVoiceSession().catch(() => {});
    voicePauseRequestedRef.current = false;
    await stopSpeechOutput();
    setToast("Voice conversation ended.");
  };
  useEffect(() => {
    let active = true;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    addNativeVoiceSessionListener("voiceSessionPaused", () => {
      if (!active) return;
      voicePauseRequestedRef.current = true;
      voiceQueueRef.current = [];
      voiceStopRef.current?.(); voiceStopRef.current = null;
      setVoiceActive(false);
      setVoicePaused(true);
      void stopSpeechOutput();
      setToast("Voice paused from the Android notification. Open Life-OS and tap Resume conversation when ready.");
    }).then(value => {
      if (active && value) handles.push(value);
      else if (value) void value.remove();
    }).catch(() => {});
    addNativeVoiceSessionListener("voiceSessionStopped", () => {
      if (!active) return;
      voicePauseRequestedRef.current = true;
      voiceQueueRef.current = [];
      voiceStopRef.current?.(); voiceStopRef.current = null;
      setVoiceActive(false);
      setVoicePaused(false);
      void stopSpeechOutput();
      setToast("The Android voice session has ended. Start a new conversation whenever you're ready.");
    }).then(value => {
      if (active && value) handles.push(value);
      else if (value) void value.remove();
    }).catch(() => {});
    return () => { active = false; handles.forEach(handle => void handle.remove()); };
  }, []);

  const setAutomaticVoice = async (enabled: boolean) => {
    if (!enabled) {
      settings({ voiceAutoStart: false });
      autoVoiceAttemptedRef.current = false;
      if (voiceActiveRef.current) await toggleVoice();
      return;
    }
    const current = await getPermissionStatus("microphone").catch(() => null);
    if (current?.status === "granted") {
      settings({ voiceAutoStart: true });
      await activateVoice(false);
      setToast("Automatic voice is enabled when Life-OS is open and visible.");
      return;
    }
    if (current?.status === "permanently-denied" || current?.canAskAgain === false) {
      setToast("Microphone access is blocked. Open Settings → Permissions & External Access to allow it.");
      return;
    }
    setPermissionRequest({ permission: "microphone", source: "settings" });
  };

  const continuePermissionRequest = async () => {
    const pending = permissionRequest;
    if (!pending || permissionRequestBusy) return;
    setPermissionRequestBusy(true);
    setPermissionRequest(null);
    const specialStartupPermission = pending.source === "startup" && (pending.permission === "usage-stats" || pending.permission === "health-connect");
    let waitingForSpecialReturn = specialStartupPermission;
    if (specialStartupPermission) startupSpecialPermissionAwaitingRef.current = true;
    try {
      const result = await requestPermission(pending.permission);
      if (specialStartupPermission && result.status === "unavailable") {
        waitingForSpecialReturn = false;
        startupSpecialPermissionAwaitingRef.current = false;
      }
      if (result.status !== "granted") {
        if (pending.permission === "microphone") settings({ voiceAutoStart: false });
        if (pending.permission === "notifications") settings({ notifications: false });
        setToast(result.explanation || `${pending.permission} access was not granted. You can retry from Permissions & External Access.`);
      } else if (pending.permission === "microphone") {
        if (pending.source === "startup") {
          // Request microphone access as part of the all-relevant-permissions setup,
          // but do not silently enable always-on startup listening.
          settings({ voiceAutoStart: startupMicrophoneAutoStartRef.current });
          startupMicrophoneGrantedRef.current = startupMicrophoneAutoStartRef.current;
        } else {
          settings({ voiceAutoStart: true });
          await activateVoice(false);
        }
      } else if (pending.permission === "notifications") {
        settings({ notifications: true });
        setToast("Notifications are enabled. Life-OS can now schedule your selected reminders.");
      } else if (pending.permission === "location" && pending.source === "weather") {
        await runCurrentWeather();
      }
    } catch (error) {
      if (specialStartupPermission) {
        waitingForSpecialReturn = false;
        startupSpecialPermissionAwaitingRef.current = false;
      }
      setToast(error instanceof Error ? error.message : "Permission request failed.");
    } finally {
      setPermissionRequestBusy(false);
      if (pending.source === "startup" && !waitingForSpecialReturn) {
        const next = startupPermissionQueueRef.current.shift();
        if (next) setPermissionRequest(next);
        else if (startupMicrophoneGrantedRef.current) void activateVoice(false);
      }
    }
  };
  const cancelPermissionRequest = () => {
    const pending = permissionRequest;
    setPermissionRequest(null);
    if (pending?.permission === "microphone") settings({ voiceAutoStart: false });
    if (pending?.permission === "notifications") settings({ notifications: false });
    if (pending?.permission === "location") setIntegrationStatus("Location permission was not requested. Enter a city below to check weather without location access.");
    if (pending?.source === "startup") {
      const next = startupPermissionQueueRef.current.shift();
      if (next) setPermissionRequest(next);
      else if (startupMicrophoneGrantedRef.current) void activateVoice(false);
    }
  };

  // Keep startup calm: the opening line is intentionally short and is not inserted
  // into the conversation history as an unsolicited paragraph.
  useEffect(() => {
    if (!draftRead || !authReady || startupGreetingStartedRef.current) return;
    startupGreetingStartedRef.current = true;
    const cycle = runAssistantManagers(d);
    setManagerCycle(cycle);
    const greeting = `Welcome back${d.settings.name ? `, ${d.settings.name}` : ""}. I'm ready when you are.`;
    if (d.settings.voiceAutoWelcome !== false) {
      const speak = speakText(greeting).then(() => undefined).catch(() => undefined);
      const safetyTimeout = new Promise<void>(resolve => window.setTimeout(resolve, 12000));
      welcomeSpeechPromiseRef.current = Promise.race([speak, safetyTimeout]);
    } else {
      welcomeSpeechPromiseRef.current = Promise.resolve();
    }
  }, [draftRead, authReady]);

  // Build a contextual, one-at-a-time permission queue after the welcome is visible.
  // A short in-app explanation precedes Android's runtime prompt; a prior denial is not nagged on every launch.
  useEffect(() => {
    if (!draftRead || !authReady || startupPermissionFlowRef.current) return;
    startupPermissionFlowRef.current = true;
    void (async () => {
      const queue: Array<{ permission: PermissionName; source: "startup" }> = [];
      let microphoneGranted = false;
      const autoStartVoice = d.settings.voiceAutoStart === true;
      startupMicrophoneAutoStartRef.current = autoStartVoice;
      const microphone = await getPermissionStatus("microphone").catch(() => null);
      if (microphone?.status === "granted") microphoneGranted = autoStartVoice;
      else if (microphone?.status === "not-requested") queue.push({ permission: "microphone", source: "startup" });
      else if (autoStartVoice) {
        settings({ voiceAutoStart: false });
        if (microphone) setToast("Automatic voice is paused because microphone access is denied or blocked. You can retry in Settings → Permissions & External Access.");
      }
      if (d.settings.notifications) {
        const notifications = await getPermissionStatus("notifications").catch(() => null);
        if (notifications?.status === "not-requested") queue.unshift({ permission: "notifications", source: "startup" });
        else if (notifications && notifications.status !== "granted") setToast("Notifications are not enabled. You can manage access in Settings → Permissions & External Access.");
      }
      if (isNativeAndroid()) {
        const usage = await getPermissionStatus("usage-stats").catch(() => null);
        if (usage?.status === "not-requested") queue.push({ permission: "usage-stats", source: "startup" });
        const health = await getPermissionStatus("health-connect").catch(() => null);
        if (health?.status === "not-requested") queue.push({ permission: "health-connect", source: "startup" });
      }
      // Ask notification permission before activating the microphone so the recognizer
      // cannot capture speech while a second Android permission dialog is displayed.
      startupMicrophoneGrantedRef.current = microphoneGranted;
      if ((microphoneGranted || queue.some(item => item.permission === "microphone")) && welcomeSpeechPromiseRef.current) await welcomeSpeechPromiseRef.current.catch(() => {});
      startupPermissionQueueRef.current = queue.slice(1);
      if (queue.length) setPermissionRequest(queue[0]);
      else if (microphoneGranted) await activateVoice(false);
    })();
  }, [draftRead, authReady]);

  useEffect(() => {
    const resumeStartupPermissions = () => {
      if (!startupSpecialPermissionAwaitingRef.current || document.visibilityState === "hidden") return;
      startupSpecialPermissionAwaitingRef.current = false;
      const next = startupPermissionQueueRef.current.shift();
      if (next) setPermissionRequest(next);
      else if (startupMicrophoneGrantedRef.current) void activateVoice(false);
    };
    window.addEventListener("focus", resumeStartupPermissions);
    document.addEventListener("visibilitychange", resumeStartupPermissions);
    return () => {
      window.removeEventListener("focus", resumeStartupPermissions);
      document.removeEventListener("visibilitychange", resumeStartupPermissions);
    };
  }, []);

  const addMemory = () => {
    if (!memo.trim()) return;
    patch({ memory: [createMemory(memo, memoCategory, memoScope, { sensitive: memoSensitive, purpose: memoPurpose }), ...d.memory] }); setMemo(""); setMemoPurpose(""); setMemoSensitive(false);
  };
  const editMemory = (row: any) => {
    const next = prompt("Edit this memory", String(row.text || ""));
    if (next === null) return;
    if (!next.trim()) { setToast("Memory text cannot be empty."); return; }
    patch({ memory: d.memory.map((item: any) => item.id === row.id ? { ...normaliseMemory(item), text: next.trim().slice(0, 1000), updatedAt: new Date().toISOString() } : item) });
  };

  const profileField = (k: keyof Profile, label: string, type = "text", options?: string[]) => (
    <label>{label}
      {options
        ? <select value={d.settings.profile[k]} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value } })}>{options.map(o => <option key={o} value={o}>{o}</option>)}</select>
        : <input type={type} value={d.settings.profile[k] ?? ""} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value.slice(0, 500) } })} />}
    </label>
  );

  const actions = (kind: Kind, row: any) => (
    <>
      <button className="icon-btn" title="Edit" onClick={() => open(kind, row)}><Pencil size={13} /></button>
      <button className="icon-btn" title="Delete" onClick={() => remove(FORMS[kind].list, row.id)}><Trash2 size={13} /></button>
    </>
  );
  const card = (title: string, icon: any, rows: any[], kind: Kind, text: (r: any) => string, extra?: (r: any) => any) => (
    <div className="card">
      <h3>{icon}{title}</h3>
      {rows.length ? rows.map(r => (
        <div className="list-row" key={r.id}>
          <span className="grow">{text(r)}</span>
          {extra?.(r)}
          {actions(kind, r)}
        </div>
      )) : <p className="muted">No entries yet.</p>}
    </div>
  );
  const progress = (g: any) => (
    <>
      <button className="icon-btn" title="Less progress" onClick={() => update("goals", g.id, { progress: Math.max(0, Number(g.progress || 0) - 10) })}>−</button>
      <button className="icon-btn" title="More progress" onClick={() => update("goals", g.id, { progress: Math.min(100, Number(g.progress || 0) + 10) })}>+</button>
    </>
  );
  const goalText = (g: any) => `${g.title}${g.target ? " · by " + g.target : ""} · ${g.progress || 0}%`;

  const addButton = (label: string, kind: Kind, preset?: any) => <button className="secondary" onClick={() => open(kind, preset)}><Plus size={14} />{label}</button>;
  const head = (title: string, sub: string) => <div className="head"><div><small>LIFE OS WORKSPACE</small><h1>{title}</h1><p>{sub}</p></div></div>;
  const stat = (title: string, value: any, sub: string) => <div className="card stat"><small>{title}</small><b>{value}</b><span>{sub}</span></div>;

  const taskRow = (t: Task) => (
    <div className="row" key={t.id}>
      <input type="checkbox" checked={t.done} onChange={e => patch({ tasks: toggleTask(d.tasks, t.id, e.target.checked, uid()) })} />
      <div className="grow"><b>{t.title}</b><small>{t.area} · {t.due} · {t.time}{t.repeat !== "None" ? " · " + t.repeat : ""}</small></div>
      <em className={t.priority}>{t.priority}</em>
      <button className={"icon-btn" + (t.remind ? " on" : "")} title={t.remind ? "Reminder on" : "Reminder off"} onClick={() => { update("tasks", t.id, { remind: !t.remind }); setToast(t.remind ? "Reminder off." : "Reminder on. It rings in the Android app."); }}>
        {t.remind ? <Bell size={13} /> : <BellOff size={13} />}
      </button>
      {actions("task", t)}
    </div>
  );

  const pending = d.tasks.filter(t => !t.done);
  const done = d.tasks.filter(t => t.done);
  const doneOn = (t: Task) => t.completedOn || t.due;
  const sorted = [...d.tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due + a.time).localeCompare(b.due + b.time));
  const month = thisMonth();
  const habitBox = (h: any) => <input type="checkbox" checked={h.doneOn === today()} onChange={e => update("habits", h.id, { doneOn: e.target.checked ? today() : null, history: mark(h.history, today(), e.target.checked), createdOn: h.createdOn || today() })} />;
  const patterns = buildPatterns(d);
  const sharing = GROUPS.filter(g => sharedGroups(d).includes(g[0])).map(g => g[1]);

  const formModal = modal !== "" && (
    <div className="shade">
      <div className="modal">
        <div className="between"><h2>{form.id ? "Edit" : "Add"} {FORMS[modal].name}</h2><button onClick={close}><X /></button></div>
        <div className="fields">
          {FORMS[modal].fields.map(f => (
            <label key={f.k}>{f.label}
              {f.options ? (
                <select value={form[f.k] ?? ""} onChange={e => setForm({ ...form, [f.k]: e.target.value })}>
                  {f.options.map(o => <option key={o} value={o}>{o || "—"}</option>)}
                </select>
              ) : f.type === "checkbox" ? (
                <input type="checkbox" checked={!!form[f.k]} onChange={e => setForm({ ...form, [f.k]: e.target.checked })} />
              ) : (
                <input type={f.type || "text"} value={form[f.k] ?? ""} onChange={e => setForm({ ...form, [f.k]: e.target.value })} />
              )}
            </label>
          ))}
          {modal === "document" && (
            <label>Attach TXT / Markdown / CSV
              <input type="file" onClick={expectAway} accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                const content = await file.text();
                setForm((f: any) => ({ ...f, name: f.name || file.name, notes: content.slice(0, 40000) }));
              }} />
            </label>
          )}
        </div>
        <div className="between"><button className="secondary" onClick={close}>Cancel</button><button className="primary" onClick={saveForm}>Save</button></div>
      </div>
    </div>
  );

  return (
    <div className={`app ${d.settings.theme} ${d.settings.reduceMotion ? "reduce-motion" : ""}`}>
      <aside>
        <div className="logo"><span className="logo-mark">L</span><span className="logo-word">LIFE OS</span><small>PERSONAL LIFE SYSTEM</small></div>
        <nav aria-label="Main navigation">{NAV.map(([id, label]) => { const I = icons[id]; return <button key={id} className={activeNavPage === id ? "active" : ""} aria-current={activeNavPage === id ? "page" : undefined} onClick={() => setPage(id)}><I size={19} /><span>{label}</span></button>; })}</nav>
        <div className="aside-status"><span className={onlineActive ? "status-dot online" : "status-dot"}></span><span>{onlineActive ? "Online AI enabled" : authSession ? "Signed in · Offline" : "Local mode"}</span></div>
      </aside>
      <main>
        <header>
          <div><b>{pageTitle}</b><small>{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</small></div>
          <div className="header-status"><span className={onlineActive ? "connection-chip online" : "connection-chip"}>{onlineActive ? <Wifi size={14}/> : <WifiOff size={14}/>} {onlineActive ? "Online" : "Offline"}</span>{listening && <span className="connection-chip online">Voice active</span>}<button className="profile-chip" onClick={() => { if (page !== "home") setPage("home"); void toggleVoice(); }} aria-label={listening ? "Pause voice conversation" : voicePaused ? "Resume voice conversation" : "Open AI Companion voice"}>{listening ? <MicOff size={16}/> : <Mic size={16}/>}</button><button className="profile-chip" onClick={() => setPage("settings")} aria-label="Open settings"><ShieldCheck size={16}/></button></div>
        </header>
        <section>
          {page === "home" && <>
            <div className="companion-home">
              <div className="companion-hero">
                <div className="companion-hero-copy">
                  <small className="eyebrow">LIFE-OS · YOUR AI COMPANION</small>
                  <h1>{new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}{d.settings.name ? `, ${d.settings.name}` : ""}</h1>
                  <p>I'm here when you need me. Tell me what matters today.</p>
                  <div className={`companion-status companion-status--${companionOrbState}`} role="status">
                    <span className="companion-status__dot" />
                    <span>{companionOrbLabel}</span>
                    {onlineActive && <span className="companion-status__online">· Online AI</span>}
                  </div>
                  <div className="actions companion-hero-actions">
                    <button className="primary" onClick={() => void toggleVoice()}>{listening ? <MicOff size={15}/> : <Mic size={15}/>} {listening ? "Pause conversation" : voicePaused ? "Resume conversation" : "Start talking"}</button>{voicePaused && <button className="secondary" onClick={() => void endVoiceConversation()}>End session</button>}
                    <button className="secondary" onClick={() => setPage("settings")}>Voice & privacy settings</button>
                  </div>
                </div>
                <div className="companion-orb-stage">
                  <CompanionOrb state={companionOrbState} level={companionOrbLevel} />
                  <span className="companion-orb-caption">{companionOrbLabel}</span>
                </div>
              </div>

              <CompanionDailyBrief
                brief={dailyBrief}
                doneToday={proactiveDashboard.doneToday}
                openToday={proactiveDashboard.openToday}
                overdue={proactiveDashboard.overdue}
                studyOpen={proactiveDashboard.studyOpen}
                onMorning={() => startProactive("morning")}
                onEvening={() => startProactive("evening")}
              />

              <div className="companion-prompt-strip" aria-label="Suggested requests">
                <button onClick={() => void send("Plan my day around my priorities and available time.")}> <CalendarDays size={15} /> Plan my day</button>
                <button onClick={() => void send("Review my progress and tell me what deserves attention.")}> <ChartNoAxesCombined size={15} /> Review progress</button>
                <button onClick={() => void send("Help me balance study, health and rest this week.")}> <HeartPulse size={15} /> Balance my week</button>
                <button onClick={() => void send("Find current global youth, volunteering and public-health opportunities relevant to my interests.")}> <Sparkles size={15} /> Find opportunities</button>
              </div>

              <div className="companion-chat card">
                <div className="between companion-chat-heading">
                  <div><small className="eyebrow">ONE CONVERSATION · ALL YOUR LIFE CONTEXT</small><h2>Talk to your Companion</h2><span className="companion-session-name">{(d.conversations || []).find(item => item.id === activeConversationId)?.title || "New conversation"}</span></div>
                  <div className="actions companion-chat-toolbar">
                    <button className="icon-btn" onClick={createConversation} aria-label="Start a new conversation" title="New conversation"><PlusCircle size={17}/></button>
                    <button className="icon-btn" onClick={() => setShowHistory(value => !value)} aria-label="Show conversation history" aria-expanded={showHistory} aria-controls="companion-history-panel" title="Conversation history"><History size={17}/></button>
                    {activeChats.length > 0 && <button className="icon-btn" onClick={clearActiveConversation} aria-label="Clear current conversation" title="Clear current conversation"><Trash2 size={16}/></button>}
                    <button className="icon-btn companion-mic-button" onClick={() => void toggleVoice()} aria-label={listening ? "Pause voice conversation" : "Start voice conversation"}>{listening ? <MicOff size={17} /> : <Mic size={17} />}</button>
                  </div>
                </div>
                {showHistory && <div className="companion-history" id="companion-history-panel" role="region" aria-label="Saved conversations">
                  <div className="companion-history-search"><Search size={15}/><input value={historySearch} onChange={event => setHistorySearch(event.target.value)} placeholder="Search saved conversations" aria-label="Search conversation history" /></div>
                  <div className="companion-history-list">
                    {orderedConversations.filter(item => {
                      const searchText = `${item.title} ${d.chats.filter(message => message.conversationId === item.id).map(message => message.content).join(" ")}`;
                      return searchText.toLowerCase().includes(historySearch.trim().toLowerCase());
                    }).map(item => (
                      <div className={`companion-history-item ${item.id === activeConversationId ? "active" : ""}`} key={item.id}>
                        <button className="companion-history-open" onClick={() => resumeConversation(item.id)}><b>{item.title}</b><small>{new Date(item.updatedAt).toLocaleString()}</small></button>
                        <button className="icon-btn" onClick={() => deleteConversation(item.id)} aria-label={`Delete conversation ${item.title}`} title="Delete conversation"><Trash2 size={14}/></button>
                      </div>
                    ))}
                    {!orderedConversations.length && <p className="muted">Your saved conversations will appear here.</p>}
                  </div>
                </div>}
                <div className="messages companion-messages" aria-live="polite" aria-relevant="additions text" aria-label="Conversation messages">
                  {activeChats.length === 0 && <div className="welcome companion-welcome"><CompanionOrb state="idle" size="compact"/><h3>I'm ready to help.</h3><p>Ask naturally. I'll coordinate the right Life-OS capabilities behind the scenes.</p></div>}
                  {activeChats.map(m => (
                    <div key={m.id} className={"bubble " + m.role}>
                      <small>{m.role === "user" ? "YOU" : (m.agent || "AI COMPANION").toUpperCase()}{m.createdAt ? ` · ${new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}</small>
                      <p>{m.content}</p>
                      {m.role === "assistant" && <div className="actions">
                        {speaking && speakingText === m.content ? <button className="secondary" onClick={() => void stopSpeechOutput()}><Square size={13}/> Stop</button> : <button className="secondary" onClick={() => void speakText(m.content)}><Volume2 size={14}/> Listen</button>}
                        <button className="secondary" aria-label="This response was helpful" onClick={() => patch({ feedback: feedbackForReply(d, m.id, "helpful") })}>Helpful</button>
                        <button className="secondary" aria-label="This response was not helpful" onClick={() => patch({ feedback: feedbackForReply(d, m.id, "not-helpful") })}>Not helpful</button>
                      </div>}
                      {(m.actions || []).map((a: Action) => (
                        <div className="suggestion" key={a.id}>
                          <small className="suggestion-meta">{a.status ? (a.status === "added" ? "Approved and saved" : "Dismissed") : "Suggestion only · nothing changes until you approve"}</small>
                          <span>{a.type === "task" ? `Task: ${a.title} · ${a.due} ${a.time}${a.repeat !== "None" ? " · " + a.repeat : ""}` : a.type === "record" ? a.label : `Remember: ${a.text}`}</span>
                          {a.status ? <em>{a.status === "added" ? "Added" : "Skipped"}</em> : <>
                            <button className="primary" onClick={() => decide(m.id, a, true)}>Add</button>
                            <button className="secondary" onClick={() => decide(m.id, a, false)}>Skip</button>
                          </>}
                        </div>
                      ))}
                    </div>
                  ))}
                  {busy && <div className="companion-thinking" role="status"><span className="thinking-dots"><i/><i/><i/></span> Thinking through your request…</div>}
                </div>
                {speaking && <div className="companion-playback" role="status"><div><span className="companion-playback-dot"/> Speaking response</div><div className="companion-playback-track"><span style={{ width: `${speakingText.length ? Math.min(100, (speechPosition / speakingText.length) * 100) : 0}%` }}/></div><button className="icon-btn" onClick={() => void stopSpeechOutput()} aria-label="Stop voice playback"><Square size={14}/></button></div>}
                <div className="companion-compose-wrap">
                  {listening && <div className="voice-status" role="status"><span className="companion-status__dot"/><span>{liveTranscript || "Listening is active for this session. Speak naturally to interrupt a reply."}</span><span className="voice-activity-meter" aria-label={`Microphone activity ${Math.round(voiceInputLevel * 100)} percent`}><i style={{ transform: `scaleX(${voiceInputLevel})` }}/></span></div>}
                  <form className="companion-compose" onSubmit={event => { event.preventDefault(); void send(); }}>
                    <input value={q} onChange={event => setQ(event.target.value)} placeholder="Message your AI Companion…" aria-label="Message your AI Companion" />
                    <button className="companion-compose-mic" type="button" onClick={() => void toggleVoice()} aria-label={listening ? "Stop voice input" : "Start voice input"}>{listening ? <MicOff size={18}/> : <Mic size={18}/>}</button>
                    <button className="primary companion-send" disabled={busy || !q.trim()} aria-label="Send message"><Send size={17}/></button>
                  </form>
                  <div className="companion-compose-footer"><span>Private records stay local unless you explicitly enable and approve sharing.</span><div className="companion-quick-voice" role="group" aria-label="Companion voice selection"><button type="button" title={d.settings.voiceProfiles?.[d.settings.voiceOutputLanguage || "en"]?.male ? "Use assigned male voice" : "Assign a male voice in Settings first"} disabled={!d.settings.voiceProfiles?.[d.settings.voiceOutputLanguage || "en"]?.male} className={(d.settings.voiceGender || "system") === "male" ? "active" : ""} aria-pressed={(d.settings.voiceGender || "system") === "male"} onClick={() => settings({ voiceGender: "male" })}>Male</button><button type="button" title={d.settings.voiceProfiles?.[d.settings.voiceOutputLanguage || "en"]?.female ? "Use assigned female voice" : "Assign a female voice in Settings first"} disabled={!d.settings.voiceProfiles?.[d.settings.voiceOutputLanguage || "en"]?.female} className={(d.settings.voiceGender || "system") === "female" ? "active" : ""} aria-pressed={(d.settings.voiceGender || "system") === "female"} onClick={() => settings({ voiceGender: "female" })}>Female</button><button type="button" className={(d.settings.voiceGender || "system") === "system" ? "active" : ""} aria-pressed={(d.settings.voiceGender || "system") === "system"} onClick={() => settings({ voiceGender: "system" })}>Auto</button></div><button className="text-link" type="button" onClick={() => setPage("settings")}>Voice settings</button></div>
                </div>
                <small className="muted">Important decisions should be checked. Suggestions that change your records always require your approval.</small>
              </div>

              <div className="companion-context-grid" aria-label="Your personal context">
                <button className="companion-context-card" onClick={() => void send("Review my open tasks and identify the best next action.")}><span className="context-icon"><ClipboardList size={17}/></span><b>Tasks</b><strong>{d.tasks.filter(task => !task.done).length}</strong><small>Open items</small></button>
                <button className="companion-context-card" onClick={() => void send("Review my goals and tell me what progress needs attention.")}><span className="context-icon"><Target size={17}/></span><b>Goals</b><strong>{d.goals.length}</strong><small>Tracked goals</small></button>
                <button className="companion-context-card" onClick={() => void send("Summarise my latest reports, insights and important findings.")}><span className="context-icon"><ChartNoAxesCombined size={17}/></span><b>Insights</b><strong>{d.findings.length}</strong><small>Recorded findings</small></button>
                <button className="companion-context-card" onClick={() => void send("Show and review my saved global opportunities.")}><span className="context-icon"><Bookmark size={17}/></span><b>Opportunities</b><strong>{savedOpportunities.length}</strong><small>Saved listings</small></button>
              </div>
              <GlobalOpportunities opportunities={opportunityCandidates} savedIds={savedOpportunityIds} remindedIds={(d.opportunityReminders||[]).map(item=>item.opportunityId)} canRefresh={Boolean(authSession?.access_token && autonomyServiceActive && d.autonomyPreferences?.enabled)} refreshing={opportunityRefreshing} onRefresh={() => void refreshGlobalOpportunities()} onSave={saveOpportunity} onReminder={toggleOpportunityReminder} />

              <div className="companion-workspace card">
                <div><small className="eyebrow">YOUR PERSONAL WORKSPACE</small><h2>Life areas, in one place</h2><p className="muted">Manage the records behind your Companion's guidance. You never need to choose or message an individual agent.</p></div>
                <div className="companion-workspace-actions">
                  <button className="shortcut-card tone-teal" onClick={() => { setPage("life"); setLifeGroup("plan"); setLifeView("planner"); }}><CalendarDays /><span><b>Personal workspace</b><small>Tasks, health, study, finance and spiritual growth</small></span></button>
                  <button className="shortcut-card tone-violet" onClick={() => setPage("insights")}><ChartNoAxesCombined /><span><b>Progress & insights</b><small>Review patterns and recorded progress</small></span></button>
                </div>
              </div>
            </div>
          </>}

          {page === "intelligence" && <>
            {head("Central Brain", "The single coordinator behind your Companion. This view shows how requests are routed and checked; conversations start in AI Companion.")}
            <div className="stats central-brain-stats">
              {stat("Managers", managerCycle.reports.length, "Scoped management portfolios")}
              {stat("Specialists", AGENTS.length, "Controlled capabilities")}
              {stat("Brain runs", (d.brainRuns || []).length, "Recent private traces")}
              {stat("Findings", managerCycle.reports.reduce((sum, report) => sum + report.findings.length, 0), "From permitted local records")}
              {stat("Conversation turns", d.chats.length, "In Companion history")}
            </div>
            <div className="central-brain-flow card">
              <div className="central-brain-node central-brain-node--companion"><Sparkles size={17} /><span><b>AI Companion</b><small>Your only AI interaction point</small></span></div>
              <div className="central-brain-flow-line"><span>Request context · permissions · intent</span></div>
              <div className="central-brain-node central-brain-node--brain"><BrainCircuit size={20} /><span><b>Central Brain</b><small>Plan · route · evaluate · combine</small></span></div>
              <div className="central-brain-flow-line"><span>Controlled delegation · least-privilege access</span></div>
              <div className="central-brain-manager-pills">{managerDashboard(managerCycle).map(item => <span key={item.id}>{item.title}</span>)}</div>
              <p className="muted">Specialists return scoped results to their manager. Managers return evidence and limitations to the Central Brain. Agents do not freely message one another.</p>
            </div>
            <div className="between"><h2>Independent manager checks</h2><span className="state-pill">Updated {new Date(managerCycle.generatedAt).toLocaleTimeString()}</span></div>
            <div className="manager-grid central-review-grid">{managerDashboard(managerCycle).map(item => <div className="manager-card" key={item.id}><div className="between"><b>{item.title}</b><span className={`state-pill ${item.firstStatus === "verified" && item.centralStatus === "verified" ? "good" : ""}`}>{item.centralStatus}</span></div><small>{item.specialists.length} primary specialists · {item.findings} local finding(s) · Manager: {item.firstStatus} · Central replay: {item.centralStatus}</small><small>{item.note}</small></div>)}</div>
            <div className="card brain-trace-card"><div className="between"><h2>Central Brain execution traces</h2><span className="state-pill">Local metadata only</span></div><p className="muted">These traces record routing and workload metrics, not your message text or private record contents.</p>{(d.brainRuns || []).slice(0, 6).map(run => <div className="list-row" key={run.id}><div className="between"><b>{run.requestKind.replaceAll("-", " ")} · {run.complexity}</b><span className={`state-pill ${run.status === "completed" ? "good" : "warn"}`}>{run.status}</span></div><small>{run.managers.length} manager(s) · {run.agents.length} specialist(s) · {run.recordsRetrieved}/{run.recordsScanned} records retrieved · {run.durationMs} ms</small><small>{new Date(run.completedAt).toLocaleString()} · {Math.round(run.confidence * 100)}% routing confidence</small></div>)}{!(d.brainRuns || []).length && <p className="muted">Execution metrics will appear after your next Companion request.</p>}</div>
            <div className="card"><div className="between"><h2>Recent coordinated findings</h2><span className="state-pill">Read-only oversight</span></div><Findings findings={d.findings.slice(0, 10)} />{!d.findings.length && <p className="muted">No findings have been recorded yet.</p>}</div>
          </>}

          {page === "agents" && <>
            {head("Managers & Agents", "The internal workforce of Life-OS. Give instructions through AI Companion; this area is for visibility, health and permissions, not separate agent conversations.")}
            <div className="between"><h2>Manager network</h2><span className="state-pill good">Central Brain coordinated</span></div>
            <div className="manager-grid">{managerDashboard(managerCycle).map(item => <div className="manager-card" key={item.id}><b>{item.title}</b><small>{item.specialists.length} assigned specialists · {item.findings} current local finding(s)</small><small>Manager check: {item.firstStatus} · Central check: {item.centralStatus}</small><small>{item.note}</small></div>)}</div>
            <div className="between"><h2>17 specialised agents</h2><span className="state-pill">Controlled access</span></div>
            <div className="agent-toolbar"><label>Filter specialists<select value={agentArea} onChange={e => setAgentArea(e.target.value)}>{AGENT_AREAS.map(area => <option key={area}>{area}</option>)}</select></label><span className="muted">Select a specialist to inspect its scope.</span></div>
            <div className="agent-grid">{AGENTS.filter(a => agentArea === "All" || a.area === agentArea).map(a => <button key={a.id} className={`agent-tile ${agent === a.id ? "selected" : ""}`} onClick={() => setAgent(a.id)}><span className="agent-symbol"><Bot size={18}/></span><span><b>{a.name}</b><small>{a.area}</small></span></button>)}</div>
            {AGENTS.filter(a => a.id === agent).map(a => <div className="card agent-detail" key={a.id}><div className="between"><div><small className="eyebrow">{a.area.toUpperCase()} SPECIALIST</small><h2>{a.name}</h2></div><span className="agent-icon"><Bot size={23}/></span></div><p>{a.description}</p><p className="muted">This specialist is invoked only through Central Brain routing. Direct agent chat and unrestricted agent-to-agent access are disabled by design.</p><Findings findings={d.findings.filter(x => x.agentId === a.id)} /></div>)}
            <AutonomyCenter d={d} setData={setData} token={autonomyServiceActive && authSession ? authSession.access_token : ""} notify={setToast} />
          </>}

          {page === "life" && <>
            <div className="section-tabs life-tabs">{LIFE_GROUPS.map(([id, label]) => <button key={id} className={lifeGroup === id ? "chosen" : ""} onClick={() => { setLifeGroup(id); setLifeView(LIFE_SUBVIEWS[id][0][0]); }}>{label}</button>)}</div>
            <div className="section-tabs life-subtabs">{LIFE_SUBVIEWS[lifeGroup].map(([id, label]) => <button key={id} className={lifeView === id ? "chosen" : ""} onClick={() => setLifeView(id)}>{label}</button>)}</div>
          </>}

          {page === "life" && lifeView === "planner" && <>
            {head("My Day", "Timetable, tasks, routines and reminders.")}
            <div className="actions">{addButton("Add task", "task")}<button className="secondary" onClick={() => setPage("settings")}><Bell size={14} /> Reminder settings</button></div>
            <div className="stats">{stat("Open", pending.length, "Tasks")}{stat("Completed", done.length, "Tasks")}{stat("Due today", pending.filter(t => t.due === today()).length, "Tasks")}</div>
            <div className="card">{sorted.map(taskRow)}</div>
            <h2>Daily routines & habits</h2>
            {addButton("Add habit", "habit")}
            <div className="card">{d.habits.map(h => <div className="row" key={h.id}>{habitBox(h)}<div className="grow"><b>{h.name}</b><small>{h.area}{h.time ? " · " + h.time : ""}</small></div>{actions("habit", h)}</div>)}</div>
            <details className="card"><summary>Optional guided activities and learning coach</summary><Coach d={d} setData={setData} /></details>
          </>}

          {page === "life" && lifeView === "health" && <>
            {head("Health", "Health, diet, sleep, medication and skincare.")}
            <div className="actions">{addButton("Health check-in", "checkin")}{addButton("Log meal", "meal")}{addButton("Medication", "med")}{addButton("Skincare note", "skincare")}</div>
            <div className="grid">
              {card("Health check-ins", <HeartPulse />, d.checkins, "checkin", x => `${x.date}: mood ${x.mood || "–"}/5 · energy ${x.energy || "–"}/5`)}
              {card("Medication reminders", <Pill />, d.medications, "med", x => `${x.name} · ${x.time} · ${x.instruction || ""}`, x => { const takenToday = (Array.isArray(x.takenLog) && x.takenLog.includes(today())) || isToday(x.takenAt); return <button className="secondary" onClick={() => update("medications", x.id, { takenAt: takenToday ? null : new Date().toISOString(), takenLog: mark(x.takenLog, today(), !takenToday), createdOn: x.createdOn || today() })}>{takenToday ? "Taken today · Undo" : "Mark taken"}</button>; })}
              {card("Meals & nutrition", <Apple />, d.meals, "meal", x => `${x.name} · ${x.calories || "–"} kcal · ${x.date}`)}
              {card("Skincare routine", <Activity />, d.journal.filter(x => x.category === "skincare"), "skincare", x => `${x.title} · ${x.note || ""}`)}
            </div>
            <p className="muted">Health insights are based on self-entered data. No diagnosis or medication changes are provided.</p>
            <LifeModules d={d} setData={setData} notify={setToast} view="health" />
          </>}

          {page === "life" && lifeView === "finance" && <>
            {head("Finance", "Budget, expenses, income and savings goals.")}
            <div className="actions">{addButton("Add expense", "expense")}{addButton("Add income", "income")}{addButton("Monthly budget", "budget")}{addButton("Savings goal", "goal", { area: "Finance" })}</div>
            <div className="stats">{stat("Income", "₹" + total(d.income.filter(x => x.date?.startsWith(month))), "This month")}{stat("Expenses", "₹" + total(d.expenses.filter(x => x.date?.startsWith(month))), "This month")}{stat("Balance", "₹" + (total(d.income.filter(x => x.date?.startsWith(month))) - total(d.expenses.filter(x => x.date?.startsWith(month)))), "This month")}</div>
            <div className="grid">
              {card("Income", null, d.income, "income", x => `${x.label} · ₹${x.amount} · ${x.date}`)}
              {card("Expenses", null, d.expenses, "expense", x => `${x.label} · ₹${x.amount} · ${x.category || "Uncategorised"} · ${x.date}`)}
              {card("Monthly budgets", null, d.budgets, "budget", x => `${x.category} · ₹${x.amount} · ${x.month || "Every month"}`)}
              {card("Savings goals", null, d.goals.filter(x => x.area === "Finance"), "goal", goalText, progress)}
            </div>
          </>}

          {page === "life" && lifeView === "learning" && <>
            {head("Study & Career", "Assignments, learning roadmaps and professional goals.")}
            <div className="actions">{addButton("Add assignment", "study")}{addButton("Add career goal", "goal", { area: "Career" })}</div>
            <div className="grid">
              {card("Assignments & learning", <GraduationCap />, d.study, "study", x => `${x.title} · ${x.type} · ${x.due} · ${x.done ? "Done" : "Pending"}`, x => <input type="checkbox" title="Done" checked={!!x.done} onChange={e => update("study", x.id, { done: e.target.checked, completedOn: e.target.checked ? today() : null })} />)}
              {card("Career & skills", <BriefcaseBusiness />, d.goals.filter(x => ["Career", "Study"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "life" && lifeView === "spiritual" && <>
            {head("Spiritual Growth", "Bible, prayer and spiritual discipline.")}
            <div className="verse"><small>KJV · PROVERBS 16:3</small><blockquote>“Commit thy works unto the LORD, and thy thoughts shall be established.”</blockquote></div>
            <div className="actions">{addButton("Bible reading", "bible")}{addButton("Prayer note", "prayer")}{addButton("Private journal", "journal")}{addButton("Spiritual goal", "goal", { area: "Spiritual" })}</div>
            <div className="grid">
              {card("Bible reading log", <BookOpen />, d.bibleReadings, "bible", x => `${x.date} · ${x.passage} · ${x.reflection || ""}`)}
              {card("Prayer notes", <BookOpen />, d.prayers, "prayer", x => `${x.title} · ${x.note || ""}`)}
              {card("Private journal", <FileText />, d.journal.filter(x => !["skincare", "relationship"].includes(x.category)), "journal", x => `${x.title} · ${x.note || ""}`)}
              {card("Spiritual goals", <BookOpen />, d.goals.filter(x => x.area === "Spiritual"), "goal", goalText, progress)}
            </div>
            <p className="muted">Encouragement without guilt when a planned habit is missed.</p>
          </>}

          {page === "life" && lifeView === "personal" && <>
            {head("Personal Life", "Relationships, mental wellness and digital balance.")}
            <div className="actions">{addButton("Mood check-in", "checkin")}{addButton("Relationship reflection", "relationship")}{addButton("Personal goal", "goal")}{addButton("Digital habit", "habit", { area: "Digital" })}</div>
            <div className="grid">
              {card("Mental wellness", <Smile />, d.checkins, "checkin", x => `${x.date} · mood ${x.mood || "–"}/5 · ${x.note || ""}`)}
              {card("Relationships", <Users />, d.journal.filter(x => x.category === "relationship"), "relationship", x => `${x.title} · ${x.note || ""}`)}
              {card("Digital wellbeing", <Smartphone />, d.habits.filter(x => x.area === "Digital"), "habit", x => x.name, habitBox)}
              {card("Personal goals", <Users />, d.goals.filter(x => ["Personal", "Relationships", "Health", "Digital"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "life" && lifeView === "research" && <>
            {head("Research & Documents", "Market analysis, watchlists and document intelligence.")}
            <div className="actions">{addButton("Add watchlist item", "watch")}{addButton("Add document note", "document")}</div>
            <div className="grid">
              {card("Market research", <ChartNoAxesCombined />, d.watchlist, "watch", x => `${x.symbol} · ${x.note || ""}`)}
              {card("Document notes", <Files />, d.documents, "document", x => `${x.name} · ${String(x.notes || "").slice(0, 200)}`)}
            </div>
            <p className="muted">Live market data, trading and full PDF/DOC extraction are not connected in this starter.</p>
          </>}

          {page === "life" && lifeView === "automation" && <><div className="page-intro">{head("Automation Studio", "Smart task preparation, conflict checks and approval-controlled actions.")}</div><LifeModules d={d} setData={setData} notify={setToast} view="automation" /></>}
          {page === "life" && lifeView === "management" && <><div className="page-intro">{head("Autonomous Life Management", "Prepare, approve, execute and recover local life-management actions. Sensitive and external actions remain protected.")}</div><AutonomousManagement d={d} setData={setData} notify={setToast} /></>}
          {page === "life" && lifeView === "tools" && <><div className="page-intro">{head("Personal tools", "Helpful calculators, notes and small utilities.")}</div><More d={d} setData={setData} show="all" /></>}
          {page === "life" && lifeView === "social" && <><div className="page-intro">{head("Social media management", "Connect official platforms, organise content and approve external actions.")}</div><SocialMedia d={d} setData={setData} token={authSession?.access_token || ""} notify={setToast} /></>}
          {page === "insights" && <><div className="page-intro">{head("Life insights", "Understand your progress using the information you have recorded.")}</div><LifeModules d={d} setData={setData} notify={setToast} view="analytics" /></>}

          {page === "settings" && <>
            {head("Settings & Privacy", "AI modes, permissions, backups and security.")}
            <h2>Connected services</h2>
            <div className="card settings">
              <p className="muted">Google Calendar, Gmail and Google Tasks authentication/connectors are intentionally not included. Life-OS does not request Google sign-in or store Google tokens.</p>
              <div className="between"><b><CloudSun size={15}/> Weather & location</b><button className="secondary" disabled={integrationBusy} onClick={() => void checkWeather()}>Use current location</button></div>
              <p className="muted">Current-location weather asks Android for location only when you choose it. City weather below needs internet but does not need location permission.</p>
              <form className="actions" onSubmit={event => { event.preventDefault(); void checkCityWeather(); }}><input value={weatherCity} onChange={event => setWeatherCity(event.target.value)} placeholder="Enter a city (e.g. Kollam)"/><button className="secondary" disabled={integrationBusy || !weatherCity.trim()}>Check city weather</button></form>
              {(weatherSummary || d.settings.sky) && <small>{weatherSummary || d.settings.sky} · {d.settings.weatherUpdatedAt ? new Date(d.settings.weatherUpdatedAt).toLocaleString() : "Previously checked"}</small>}
              {integrationStatus && <p className="muted" role="status">{integrationStatus}</p>}
              <p className="muted">Email and password account access is supported when the Supabase project is configured. External account connectors are separate and are not connected.</p>
            </div>
            <PermissionCenter d={d} setData={setData} />
            <h2>Personal memory</h2>
            <div className="card settings">
              <p className="muted">Memories are encrypted with your local vault. Each memory records whether you stated it or confirmed an assistant suggestion. Inferred patterns are kept distinct from facts. Private and sensitive memories never enter online AI context. Shareable memories are used only when Personal goals sharing is enabled; the assistant must ask when information is uncertain or a new purpose is involved.</p>
              <form className="actions" onSubmit={e => { e.preventDefault(); addMemory(); }}>
                <input placeholder="Add a preference, goal, routine or decision" value={memo} onChange={e => setMemo(e.target.value)} />
                <select value={memoCategory} onChange={e => setMemoCategory(e.target.value as MemoryCategory)}><option value="preference">Preference</option><option value="goal">Goal</option><option value="routine">Routine</option><option value="project">Project</option><option value="decision">Decision</option><option value="other">Other</option></select>
                <select value={memoScope} onChange={e => setMemoScope(e.target.value as MemoryScope)}><option value="private">Private</option><option value="shareable">Shareable with AI</option></select>
                <input placeholder="Purpose (optional; e.g. study planning)" value={memoPurpose} onChange={e => setMemoPurpose(e.target.value.slice(0, 240))} />
                <label className="checkline"><input type="checkbox" checked={memoSensitive} onChange={e => setMemoSensitive(e.target.checked)} /> Sensitive information · always local-only</label>
                <button className="secondary">Remember</button>
              </form>
              <div className="row"><Search size={14}/><input className="grow" placeholder="Search your memories" value={memorySearch} onChange={e => setMemorySearch(e.target.value)} /></div>
              {searchMemories(d.memory, memorySearch, 100).map(row => <div className="list-row" key={row.id}><span className="grow"><b>{row.category}</b> · {row.text}<small>{memoryLabel(row)} · {row.sensitive ? "Sensitive · local only" : row.scope === "private" ? "Private · never sent to AI" : "Shareable · requires Personal sharing permission"}{row.purpose ? ` · Purpose: ${row.purpose}` : ""}</small></span><button className="icon-btn" title="Edit memory" onClick={() => editMemory(row)}><Pencil size={13}/></button><button className="icon-btn" title="Delete memory" onClick={() => remove("memory", row.id)}><Trash2 size={13}/></button></div>)}
              {!d.memory.length && <p className="muted">No memories saved yet.</p>}
            </div>
            <h2>Continuous research</h2>
            <ResearchCenter token={authSession?.access_token || ""} workerUrl={(import.meta.env.VITE_AI_WORKER_URL as string | undefined) || ""} enabled={d.settings.continuousResearchEnabled === true} onEnabledChange={value => settings({ continuousResearchEnabled: value })} notify={setToast} />
            <h2>Adaptive guidance</h2>
            <div className="card settings">
              <Setting title="Adaptive recommendations" detail="Use your explicit feedback and records entered in Life-OS to refine recommendation guidance. Analysis stays local; it does not train an external model." value={d.settings.adaptiveEnabled !== false} change={v => settings({ adaptiveEnabled: v })} />
              {d.settings.adaptiveEnabled !== false && buildAdaptiveSummary(d).observations.map((item, index) => <div className="list-row" key={index}>{item}</div>)}
            </div>
            <h2>Account & online access</h2>
            <div className="card settings account-card">
              <div className="account-state"><span className={authSession ? "account-avatar signed-in" : "account-avatar"}>{authSession ? <ShieldCheck size={22}/> : <LogIn size={22}/>}</span><div className="grow"><b>{authSession ? "Account connected" : "Local account only"}</b><small>{authSession?.user?.email || (authReady ? "Sign in to unlock online services." : "Checking account session…")}</small></div><span className={authSession ? "state-pill good" : "state-pill"}>{authSession ? "Signed in" : "Signed out"}</span></div>
              {!authSession && <>
                {!hasAuthConfiguration() ? <div className="config-note"><b>Account setup required</b><p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in the build environment. Account sessions are stored inside the encrypted local vault.</p></div> : <>
                  <div className="fields account-fields"><label>Email address<input type="email" autoComplete="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" required/></label><label>Password<input type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="Your account password" minLength={8} required/></label></div>
                  <div className="actions"><button className="primary" disabled={authBusy || !authEmail.trim() || authPassword.length < 8} onClick={submitAccount}>{authBusy ? "Connecting…" : authMode === "signin" ? <><LogIn size={14}/> Sign in</> : "Create account"}</button><button className="secondary" disabled={authBusy} onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setAuthError(""); setAuthMessage(""); }}>{authMode === "signin" ? "Create an account" : "I already have an account"}</button></div>
                </>}
              </>}
              {authSession && <div className="actions"><button className="secondary" disabled={authBusy} onClick={leaveAccount}><LogOut size={14}/> Sign out</button></div>}
              {authError && <p className="form-error" role="alert">{authError}</p>}{authMessage && <p className="form-message" role="status">{authMessage}</p>}
              <Setting title="Online AI mode" detail={!authSession ? "Sign in first. Local features remain available without an account." : !onlineWorkerReady ? "AI gateway URL is not configured in this build." : "Use the authenticated AI gateway. Only categories you explicitly enable below can be included."} value={onlineActive} change={v => { if (v && !authSession) { setToast("Sign in before enabling online mode."); return; } if (v && !onlineWorkerReady) { setToast("Configure VITE_AI_WORKER_URL before enabling online AI."); return; } settings({ online: v }); }} />
              {!onlineWorkerReady && <p className="muted">To enable online AI, configure VITE_AI_WORKER_URL for the deployed Cloudflare Worker. Authentication alone does not activate AI services.</p>}
              {GROUPS.map(([g, title, detail]) => <Setting key={g} title={`Share with AI: ${title}`} detail={detail} value={d.settings.share[g]} change={v => settings({ share: { ...d.settings.share, [g]: v } })} />)}
              <Setting title="Notifications" detail="Task, medication and proactive check-in reminders. Life-OS explains the purpose before requesting Android notification access." value={d.settings.notifications} change={async v => {
                if (!v) { settings({ notifications: false }); return; }
                const current = await getPermissionStatus("notifications").catch(() => null);
                if (current?.status === "granted") { settings({ notifications: true }); setToast("Notifications enabled. Reminder schedules will now be reconciled."); }
                else if (current?.status === "permanently-denied" || current?.canAskAgain === false) setToast("Notifications are blocked in Android Settings. Open Permissions & External Access to restore them.");
                else setPermissionRequest({ permission: "notifications", source: "settings" });
              }} />
              <Setting title="Proactive assistant" detail="Schedule morning, evening and weekly check-ins. Disable this to stop proactive notifications without affecting task reminders." value={d.settings.proactiveEnabled !== false} change={v => settings({ proactiveEnabled: v })} />
              <div className="fields proactive-schedule-fields">
                <label>Morning check-in<input type="time" value={d.settings.morningTime || "07:30"} onChange={e => settings({ morningTime: e.target.value })} /></label>
                <label>Evening review<input type="time" value={d.settings.eveningTime || "20:30"} onChange={e => settings({ eveningTime: e.target.value })} /></label>
                <label>Weekly review day<select value={d.settings.weeklyDay ?? 0} onChange={e => settings({ weeklyDay: Number(e.target.value) })}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((name, index) => <option key={name} value={index}>{name}</option>)}</select></label>
                <label>Weekly review time<input type="time" value={d.settings.weeklyTime || "18:00"} onChange={e => settings({ weeklyTime: e.target.value })} /></label>
              </div>
              <p className="muted">Scheduled check-ins use Android notifications while the app is inactive. They do not activate the microphone or record in the background. Tap a notification to open its guided conversation.</p>
              <div className="row"><b>Profile name</b><input placeholder="Your name" value={d.settings.name} onChange={e => settings({ name: e.target.value })} /></div>
              <div className="row"><b>Appearance</b><select value={d.settings.theme} onChange={e => settings({ theme: e.target.value })}><option value="dark">Dark</option><option value="light">Light</option></select></div>
              <div className="row">
                <b>Backup & restore</b>
                <button className="secondary" onClick={async () => { try { await backup(d); settings({ lastBackup: today() }); } catch (e) { setToast("Export not completed: " + (e instanceof Error ? e.message : e)); } }}><Download size={14} /> Export JSON</button>
                <label className="secondary">Import JSON <input type="file" onClick={expectAway} accept=".json,application/json" hidden onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file || !confirm("Replace all current data with this backup?")) return; try { setData(await restore(file)); setToast("Backup restored."); } catch (x) { setToast(String(x)); } }} /></label>
              </div>
              <h3>Encrypted cloud backup</h3>
              <p className="muted">Cloud backups contain the encrypted local vault snapshot, not readable task, health or journal records. Upload and restore are manual so one device cannot silently overwrite another device's changes.</p>
              <div className="actions">
                <button className="secondary" disabled={!authSession || cloudBusy} onClick={async () => { setCloudBusy(true); setCloudStatus(""); try { await uploadEncryptedCloudBackup(d); setCloudStatus("Encrypted cloud backup uploaded successfully."); settings({ lastBackup: today() }); } catch (error) { setCloudStatus(error instanceof Error ? error.message : "Cloud backup failed."); } finally { setCloudBusy(false); } }}>{cloudBusy ? "Working…" : "Back up to cloud"}</button>
                <button className="secondary" disabled={!authSession || cloudBusy} onClick={async () => { if (!confirm("Restore the encrypted cloud backup? Current local data will be replaced after the backup is decrypted.")) return; setCloudBusy(true); setCloudStatus(""); try { const restored = await restoreEncryptedCloudBackup(); setData(restored); setCloudStatus("Cloud backup restored. Online mode remains off until you enable it again."); } catch (error) { setCloudStatus(error instanceof Error ? error.message : "Cloud restore failed."); } finally { setCloudBusy(false); } }}>Restore from cloud</button>
              </div>
              {!authSession && <p className="muted">Sign in before using encrypted cloud backup.</p>}
              {cloudStatus && <p className={cloudStatus.toLowerCase().includes("failed") || cloudStatus.toLowerCase().includes("not ") ? "form-error" : "form-message"} role="status">{cloudStatus}</p>}
              <div className="row"><b>Clear local data</b><button className="danger" onClick={() => { if (confirm("Delete all LIFE OS data? Export a backup first.")) { clearData(); setEphemeralChats([]); setData(initial); } }}><Trash2 size={14} /> Clear data</button></div>
            </div>
            <h2>My Style</h2>
            <div className="card settings">
              <div className="fields">
                <p className="muted">These preferences are used to shape plans and recommendations. Sensitive notes such as journal and prayer entries remain excluded from agent context.</p>
                {profileField("about", "About me and my goals")}
                {profileField("tone", "Tone", "text", ["Encouraging", "Gentle", "Direct"])}
                {profileField("length", "Answer length", "text", ["Short", "Medium", "Detailed"])}
                {profileField("language", "Preferred voice and response language", "text", ["Auto detect", "English", "Malayalam", "Hindi", "Tamil"])}
                {profileField("wake", "I wake at", "time")}
                {profileField("sleep", "I sleep at", "time")}
                {profileField("focus", "My best focus time")}
                {profileField("instructions", "How I like to work")}
                {profileField("goals", "My top 3 goals")}
                {profileField("routine", "My daily routine")}
                {profileField("forget", "What I often forget")}
                {profileField("interests", "My interests")}
                {profileField("food", "Food preferences and allergies")}
                {profileField("skin", "Skin type and concerns")}
              </div>
            </div>
            <h2>AI Companion voice studio</h2>
            <div className="card settings">
              <p className="muted">Voice input uses the Android speech-recognition service when available. Speech output uses the installed system text-to-speech engine. The microphone starts only after you explicitly start a session or enable automatic start. Background continuation is off by default and, when enabled, is shown by Android's ongoing microphone notification.</p>
              <CompanionVoiceSettings
                voices={supportedVoices}
                languages={supportedVoiceLanguages}
                settings={d.settings}
                onChange={settings}
                onAssignVoice={assignCompanionVoice}
                onPreview={voice => void previewCompanionVoice(voice)}
                onInstallVoices={() => void installSystemVoices()}
                onRefresh={() => void refreshCompanionVoices()}
                onStopPreview={() => void stopSpeechOutput()}
                previewing={previewingVoice}
                audioCapabilities={voiceAudioCapabilities}
                onRefreshAudioCapabilities={() => void refreshVoiceAudioCapabilities()}
              />
              <div className="settings-divider" />
              <Setting title="Start voice conversation automatically when Life-OS opens" detail="After you approve microphone access, Life-OS can start listening when the app opens and remains visible. It never secretly listens while closed." value={d.settings.voiceAutoStart === true} change={v => { void setAutomaticVoice(v); }} />
              <Setting title="Speak a short welcome greeting" detail="Read only one short greeting. It is not added to conversation history." value={d.settings.voiceAutoWelcome !== false} change={v => settings({ voiceAutoWelcome: v })} />
              <Setting title="Save voice transcripts to conversation history" detail="When off, spoken turns and their replies remain only in temporary on-screen memory for this app session. Audio recordings are never saved. Online requests may still be processed by your configured AI service when Online AI is enabled and your sharing settings allow it." value={d.settings.saveVoiceTranscripts !== false} change={v => settings({ saveVoiceTranscripts: v })} />
              <Setting title="Continue an active voice session in the background" detail="When enabled, an explicitly started voice session may continue temporarily outside the app with an ongoing Android microphone notification, Pause and End voice actions. Open Life-OS to resume after pausing. Android may still stop it." value={d.settings.voiceContinueWhenBackground === true} change={v => settings({ voiceContinueWhenBackground: v })} />
              <div className="actions">{listening && <button className="secondary" onClick={toggleVoice}><MicOff size={14}/> Pause voice conversation</button>}{voicePaused && <button className="secondary" onClick={() => void toggleVoice()}><Mic size={14}/> Resume voice conversation</button>}{(listening || voicePaused) && <button className="danger" onClick={() => void endVoiceConversation()}>End voice session</button>}{speaking && <button className="secondary" onClick={() => void stopSpeechOutput()}><Square size={14}/> Stop speech</button>}<button className="secondary" onClick={() => setPage("home")}>Open AI Companion</button></div>
            </div>
            <h2>Accessibility & comfort</h2>
            <div className="card settings">
              <Setting title="Reduce motion" detail="Reduce or remove orb movement, pulsing and interface transitions for a calmer experience or improved accessibility." value={d.settings.reduceMotion === true} change={value => settings({ reduceMotion: value })} />
            </div>
            <p className="muted">Voice selection uses real system voices. Male/female voice profiles are assigned by preview because many TTS providers do not expose reliable gender metadata. Voice packs and supported languages depend on the device's installed speech engine.</p>
            <p className="muted">Data and backups are encrypted with your passphrase. The app locks after a minute in the background.</p>
          </>}
        </section>
      </main>
      {formModal}
      {permissionRequest && <div className="shade permission-rationale-shade" role="presentation">
        <div className="modal permission-rationale" role="dialog" aria-modal="true" aria-labelledby="permission-rationale-title">
          <div className="between"><h2 id="permission-rationale-title">{permissionRequest.permission === "microphone" ? "Enable voice conversation" : permissionRequest.permission === "location" ? "Use your location for weather" : permissionRequest.permission === "usage-stats" ? "Connect Digital Wellbeing" : permissionRequest.permission === "health-connect" ? "Connect Health Connect" : "Enable Life-OS notifications"}</h2><button className="icon-btn" disabled={permissionRequestBusy} onClick={cancelPermissionRequest} aria-label="Close"><X size={18}/></button></div>
          <p>{permissionRequest.permission === "microphone"
            ? "Life-OS needs microphone access to listen to your spoken commands and hold a natural voice conversation. Audio is used for the voice session you enable. You can pause voice at any time."
            : permissionRequest.permission === "location"
              ? "Life-OS needs approximate or precise location only to identify the local weather forecast. Your coordinates are used for the weather request and are not saved to your personal records. You can cancel and enter a city instead."
              : permissionRequest.permission === "usage-stats"
                ? "Digital Wellbeing access lets Life-OS read app foreground-duration and last-used summaries to help identify screen-time patterns. It does not read app content, keystrokes or notifications. Android opens a special Usage Access settings screen; enable Life-OS there and return to continue setup."
                : permissionRequest.permission === "health-connect"
                  ? "Health Connect lets you choose which supported health categories Life-OS may read, such as steps, sleep or exercise. Android opens its own permissions screen. You can grant only the categories you approve and change them later. Actual health-record reading is added with the Health Connect SDK adapter in Phase 2."
                  : "Life-OS needs notification access to deliver the reminders and briefings you enabled, including events, assignments and medication schedules. Android may also have a separate notification-channel setting."}</p>
          <div className="actions"><button className="secondary" disabled={permissionRequestBusy} onClick={cancelPermissionRequest}>Not now</button><button className="primary" disabled={permissionRequestBusy} onClick={() => void continuePermissionRequest()}>{permissionRequestBusy ? "Requesting…" : "Continue to Android permission"}</button></div>
        </div>
      </div>}
      {toast && <div className="toast">{toast}<button onClick={() => setToast("")}>×</button></div>}
    </div>
  );
}

