import React from "react";

export type CompanionOrbState = "idle" | "listening" | "thinking" | "responding" | "paused" | "error";

const STATE_LABELS: Record<CompanionOrbState, string> = {
  idle: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  responding: "Responding",
  paused: "Paused",
  error: "Needs attention",
};

const WAVE_BARS = Array.from({ length: 17 }, (_, index) => index);


/**
 * A voice-reactive companion visual. The level is supplied by Android SpeechRecognizer
 * RMS events while listening and by TTS character-range progress while speaking. The
 * speaking level is a progress visualisation, not a claim of measured speaker SPL.
 */
export default function CompanionOrb({
  state = "idle",
  size = "large",
  level = 0.18,
}: {
  state?: CompanionOrbState;
  size?: "large" | "compact";
  level?: number;
}) {
  const energy = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0.18));
  return (
    <div
      className={`companion-orb companion-orb--${state} companion-orb--${size}`}
      style={{ "--orb-energy": energy } as React.CSSProperties & { "--orb-energy": number }}
      role="img"
      aria-label={`AI Companion ${STATE_LABELS[state].toLowerCase()}`}
    >
      <span className="companion-orb__aura" />
      <span className="companion-orb__ring companion-orb__ring--one" />
      <span className="companion-orb__ring companion-orb__ring--two" />
      <span className="companion-orb__shell companion-orb__shell--one" />
      <span className="companion-orb__shell companion-orb__shell--two" />
      <span className="companion-orb__core" />
      <span className="companion-orb__waveform" aria-hidden="true">
        {WAVE_BARS.map(index => {
          const centreWeight = 1 - Math.abs(index - 8) / 9;
          const height = 4 + energy * (7 + centreWeight * 19);
          return <i key={index} style={{ height: `${height}px`, animationDelay: `${index * -0.071}s`, opacity: 0.38 + energy * 0.58 }} />;
        })}
      </span>
      <span className="companion-orb__spark companion-orb__spark--one" />
      <span className="companion-orb__spark companion-orb__spark--two" />
    </div>
  );
}
