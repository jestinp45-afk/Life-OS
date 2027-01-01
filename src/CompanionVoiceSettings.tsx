import React from "react";
import { Mic2, Play, RefreshCw, Volume2 } from "lucide-react";
import type { Data } from "./types";
import type { CompanionVoice } from "./companionVoice";
import type { VoiceAudioCapabilities } from "./voiceAudio";
import { languageBase, voiceDisplayName, voicesForLanguage } from "./companionVoice";

type Props = {
  voices: CompanionVoice[];
  languages: string[];
  settings: Data["settings"];
  onChange: (next: Partial<Data["settings"]>) => void;
  onAssignVoice: (gender: "male" | "female", voiceId: string) => void;
  onPreview: (voice: CompanionVoice) => void;
  onInstallVoices: () => void;
  onRefresh: () => void;
  onStopPreview: () => void;
  previewing: boolean;
  audioCapabilities: VoiceAudioCapabilities | null;
  onRefreshAudioCapabilities: () => void;
};

const OUTPUT_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ml", label: "Malayalam" },
  { value: "hi", label: "Hindi" },
  { value: "ta", label: "Tamil" },
];

export default function CompanionVoiceSettings({ voices, languages, settings, onChange, onAssignVoice, onPreview, onInstallVoices, onRefresh, onStopPreview, previewing, audioCapabilities, onRefreshAudioCapabilities }: Props) {
  const outputLanguage = settings.voiceOutputLanguage || "en";
  const languageVoices = voicesForLanguage(voices, outputLanguage);
  const canUseLanguage = languages.some(language => languageBase(language) === outputLanguage) || languageVoices.length > 0;
  const profiles = settings.voiceProfiles || {};
  const assigned = (gender: "male" | "female") => profiles[outputLanguage]?.[gender] || "";
  const activeGender = settings.voiceGender || "system";
  const activeProfileMissing = activeGender !== "system" && !assigned(activeGender);

  const voiceAssignment = (gender: "male" | "female", title: string) => (
    <div className="voice-profile-row" key={gender}>
      <label className="voice-profile-select">
        <span>{title}</span>
        <select value={assigned(gender)} onChange={event => onAssignVoice(gender, event.target.value)} disabled={languageVoices.length === 0}>
          <option value="">Use system default for {title.toLowerCase()}</option>
          {languageVoices.map(voice => <option key={voice.id} value={voice.id}>{voiceDisplayName(voice)}</option>)}
        </select>
      </label>
      <button className="secondary voice-preview-button" type="button" disabled={!assigned(gender)} onClick={() => {
        const voice = languageVoices.find(item => item.id === assigned(gender));
        if (voice) onPreview(voice);
      }} aria-label={`Preview ${title.toLowerCase()} voice`}><Play size={14}/> Preview</button>
    </div>
  );

  return (
    <div className="companion-voice-settings">
      <div className="voice-settings-intro">
        <span className="voice-settings-icon"><Mic2 size={18}/></span>
        <div><b>Companion voice identity</b><p>Choose real voices installed on this device. Preview them and assign one to each voice profile. Life-OS does not fake a male or female voice by changing pitch.</p></div>
      </div>
      <p className="muted voice-animation-note">The Companion orb reacts to microphone activity reported by Android or browser speech recognition. During speech output, its waveform follows text-to-speech range progress as a visual guide; it is not a calibrated measurement of speaker volume.</p>
      <div className="voice-settings-grid">
        <label>Active companion voice
          <select value={settings.voiceGender || "system"} onChange={event => onChange({ voiceGender: event.target.value as "system" | "male" | "female" })}>
            <option value="system">System default</option>
            <option value="male">Male voice profile</option>
            <option value="female">Female voice profile</option>
          </select>
        </label>
        <label>Spoken language
          <select value={outputLanguage} onChange={event => onChange({ voiceOutputLanguage: event.target.value })}>
            {OUTPUT_LANGUAGES.map(language => {
              const installed = languages.some(item => languageBase(item) === language.value);
              return <option key={language.value} value={language.value} disabled={!installed}>{language.label}{installed ? "" : " · voice pack unavailable"}</option>;
            })}
          </select>
        </label>
      </div>
      <div className="voice-profile-list">
        {voiceAssignment("male", "Male voice")}
        {voiceAssignment("female", "Female voice")}
      </div>
      {activeProfileMissing && <p className="voice-settings-warning" role="status">The {activeGender} profile has no voice assigned for this language yet. Until you assign one, the system default voice will be used.</p>}
      <div className="voice-settings-grid voice-settings-grid--sliders">
        <label>Speaking speed <strong>{(settings.voiceRate ?? 1).toFixed(2)}×</strong>
          <input type="range" min="0.75" max="1.35" step="0.05" value={settings.voiceRate ?? 1} onChange={event => onChange({ voiceRate: Number(event.target.value) })}/>
        </label>
        <label>Pitch <strong>{(settings.voicePitch ?? 1).toFixed(2)}</strong>
          <input type="range" min="0.75" max="1.35" step="0.05" value={settings.voicePitch ?? 1} onChange={event => onChange({ voicePitch: Number(event.target.value) })}/>
        </label>
        <label className="voice-volume-label"><span><Volume2 size={14}/> Output volume</span><strong>{Math.round((settings.voiceVolume ?? 1) * 100)}%</strong>
          <input type="range" min="0" max="1" step="0.05" value={settings.voiceVolume ?? 1} onChange={event => onChange({ voiceVolume: Number(event.target.value) })}/>
        </label>
      </div>
      <label className="voice-input-language">Input language
        <select value={settings.voiceInputLanguage || "auto"} onChange={event => onChange({ voiceInputLanguage: event.target.value })}>
          <option value="auto">Automatic detection</option>
          <option value="en-IN">English (India)</option>
          <option value="ml-IN">Malayalam (India)</option>
          <option value="hi-IN">Hindi (India)</option>
          <option value="ta-IN">Tamil (India)</option>
        </select>
      </label>
      <div className="voice-settings-footer">
        <span className="muted">{voices.length ? `${voices.length} installed voice(s) · ${languageVoices.length} for ${OUTPUT_LANGUAGES.find(item => item.value === outputLanguage)?.label || outputLanguage}` : "No installed voices were returned by the system TTS service."}{!canUseLanguage ? " Install a compatible voice pack to enable this language." : ""}</span>
        <div className="actions">
          {previewing && <button className="secondary" type="button" onClick={onStopPreview}>Stop preview</button>}
          <button className="secondary" type="button" onClick={onRefresh}><RefreshCw size={14}/> Refresh voices</button>
          <button className="secondary" type="button" onClick={onInstallVoices}>Install voice packs</button>
        </div>
      </div>
      {!languageVoices.length && <p className="voice-settings-warning" role="status">The selected output language is not currently exposed by your device's text-to-speech engine. Install the language in Android Text-to-speech settings, then refresh the voice list.</p>}
      <div className="voice-audio-capabilities">
        <div className="between"><b>Microphone processing & device support</b><button type="button" className="text-link" onClick={onRefreshAudioCapabilities}>Refresh</button></div>
        {audioCapabilities ? <>
          <div className="voice-capability-grid">
            <span>Speech recognition <strong>{audioCapabilities.recognizerAvailable ? "Available" : "Unavailable"}</strong></span>
            <span>Echo canceller support <strong>{audioCapabilities.echoCancellerAvailable ? "Device support" : "Not reported"}</strong></span>
            <span>Noise suppressor support <strong>{audioCapabilities.noiseSuppressorAvailable ? "Device support" : "Not reported"}</strong></span>
            <span>Automatic gain control <strong>{audioCapabilities.automaticGainControlAvailable ? "Device support" : "Not reported"}</strong></span>
            <span>Input activity meter <strong>{audioCapabilities.captureLevelMeter === "native-rms" ? "Live RMS" : audioCapabilities.captureLevelMeter === "speech-activity-estimate" ? "Speech activity" : "Unavailable"}</strong></span>
          </div>
          <p className="muted voice-settings-note">{audioCapabilities.note}</p>
        </> : <p className="muted">Checking microphone and audio-processing support…</p>}
      </div>
      <label className="voice-silence-setting">Pause before sending recognized speech <strong>{settings.voiceSilenceMs ?? 1050} ms</strong>
        <input type="range" min="600" max="2200" step="100" value={settings.voiceSilenceMs ?? 1050} onChange={event => onChange({ voiceSilenceMs: Number(event.target.value) })}/>
        <small className="muted">A shorter pause feels faster; a longer pause gives you more time to finish a sentence.</small>
      </label>
      <p className="muted voice-settings-note">Some Android TTS engines do not publish voice gender metadata. In that case, preview an installed voice and assign it to the Male or Female profile yourself. The chosen voice is real and remains provided by your device's speech engine.</p>
    </div>
  );
}
