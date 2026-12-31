import React from "react";

export type CompanionOrbState = "idle" | "listening" | "thinking" | "responding";

const STATE_LABELS: Record<CompanionOrbState, string> = {
  idle: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  responding: "Responding",
};

/** Lightweight CSS orb. Input activity is RMS-derived on Android and speech-activity-derived on web. */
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
      <span className="companion-orb__spark companion-orb__spark--one" />
      <span className="companion-orb__spark companion-orb__spark--two" />
    </div>
  );
}
