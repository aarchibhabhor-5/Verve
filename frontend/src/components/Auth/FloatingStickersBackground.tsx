"use client";

import React from "react";

type StickerKind = "peace" | "smiley" | "mug" | "laptop" | "pen" | "sparkle";
type DriftVariant = "stickerDriftA" | "stickerDriftB" | "stickerDriftC";

interface FloatingStickerSpec {
  id: string;
  kind: StickerKind;
  top: string;
  left: string;
  sizePx: number;
  opacity: number;
  drift: DriftVariant;
  durationSec: number;
  delaySec: number;
}

const FLOATING_STICKERS: FloatingStickerSpec[] = [
  { id: "s1", kind: "mug", top: "14%", left: "7%", sizePx: 28, opacity: 0.36, drift: "stickerDriftA", durationSec: 13, delaySec: -2 },
  { id: "s2", kind: "laptop", top: "24%", left: "16%", sizePx: 26, opacity: 0.32, drift: "stickerDriftB", durationSec: 15, delaySec: -6 },
  { id: "s3", kind: "peace", top: "42%", left: "6%", sizePx: 30, opacity: 0.36, drift: "stickerDriftC", durationSec: 12, delaySec: -4 },
  { id: "s4", kind: "sparkle", top: "57%", left: "18%", sizePx: 24, opacity: 0.38, drift: "stickerDriftA", durationSec: 11, delaySec: -8 },
  { id: "s5", kind: "pen", top: "71%", left: "9%", sizePx: 28, opacity: 0.34, drift: "stickerDriftB", durationSec: 16, delaySec: -3 },
  { id: "s6", kind: "smiley", top: "84%", left: "21%", sizePx: 26, opacity: 0.36, drift: "stickerDriftC", durationSec: 14, delaySec: -10 },

  { id: "s7", kind: "sparkle", top: "12%", left: "28%", sizePx: 22, opacity: 0.32, drift: "stickerDriftB", durationSec: 14, delaySec: -5 },
  { id: "s8", kind: "pen", top: "10%", left: "70%", sizePx: 26, opacity: 0.32, drift: "stickerDriftA", durationSec: 15, delaySec: -9 },
  { id: "s9", kind: "smiley", top: "88%", left: "73%", sizePx: 24, opacity: 0.34, drift: "stickerDriftB", durationSec: 13, delaySec: -7 },

  { id: "s10", kind: "peace", top: "18%", left: "86%", sizePx: 30, opacity: 0.36, drift: "stickerDriftC", durationSec: 14, delaySec: -1 },
  { id: "s11", kind: "smiley", top: "30%", left: "78%", sizePx: 26, opacity: 0.34, drift: "stickerDriftA", durationSec: 12, delaySec: -11 },
  { id: "s12", kind: "mug", top: "45%", left: "90%", sizePx: 28, opacity: 0.36, drift: "stickerDriftB", durationSec: 17, delaySec: -4 },
  { id: "s13", kind: "laptop", top: "61%", left: "79%", sizePx: 26, opacity: 0.32, drift: "stickerDriftC", durationSec: 13, delaySec: -8 },
  { id: "s14", kind: "sparkle", top: "75%", left: "89%", sizePx: 24, opacity: 0.38, drift: "stickerDriftA", durationSec: 11, delaySec: -6 },
  { id: "s15", kind: "pen", top: "86%", left: "83%", sizePx: 26, opacity: 0.34, drift: "stickerDriftB", durationSec: 15, delaySec: -2 },

  { id: "s16", kind: "laptop", top: "36%", left: "24%", sizePx: 24, opacity: 0.28, drift: "stickerDriftC", durationSec: 18, delaySec: -12 },
  { id: "s17", kind: "mug", top: "66%", left: "26%", sizePx: 25, opacity: 0.3, drift: "stickerDriftA", durationSec: 16, delaySec: -9 },
  { id: "s18", kind: "peace", top: "48%", left: "75%", sizePx: 26, opacity: 0.28, drift: "stickerDriftB", durationSec: 17, delaySec: -5 }
];

function StickerGraphic({ kind, sizePx }: { kind: StickerKind; sizePx: number }) {
  const style: React.CSSProperties = {
    width: `${sizePx}px`,
    height: `${sizePx}px`
  };

  if (kind === "peace") {
    return <img src="/peace_emoji.png" alt="" style={style} className="object-contain" />;
  }
  if (kind === "mug") {
    return <img src="/sticker_mug.png" alt="" style={style} className="object-contain" />;
  }
  if (kind === "laptop") {
    return <img src="/sticker_laptop.png" alt="" style={style} className="object-contain" />;
  }
  if (kind === "pen") {
    return <img src="/sticker_pen.png" alt="" style={style} className="object-contain" />;
  }
  if (kind === "smiley") {
    return (
      <svg style={style} viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="white" stroke="#1C1715" strokeWidth="5" />
        <circle cx="50" cy="50" r="38" fill="#FFD028" stroke="#1C1715" strokeWidth="3" />
        <ellipse cx="38" cy="42" rx="4.5" ry="7" fill="#1C1715" />
        <ellipse cx="62" cy="42" rx="4.5" ry="7" fill="#1C1715" />
        <path
          d="M34 56 C38 68 62 68 66 56"
          stroke="#1C1715"
          strokeWidth="4.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  return (
    <svg style={style} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <path
        d="M50 8 C50 32 68 50 92 50 C68 50 50 68 50 92 C50 68 32 50 8 50 C32 50 50 32 50 8 Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M50 16 C50 36 64 50 84 50 C64 50 50 64 50 84 C50 64 36 50 16 50 C36 50 50 36 50 16 Z"
        fill="#EAA023"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="4.5" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Renders small, translucent hero stickers drifting randomly across the page backdrop.
 */
export default function FloatingStickersBackground() {
  return (
    <div
      className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {FLOATING_STICKERS.map((sticker) => (
        <div
          key={sticker.id}
          style={{
            top: sticker.top,
            left: sticker.left,
            opacity: sticker.opacity,
            animation: `${sticker.drift} ${sticker.durationSec}s ease-in-out infinite`,
            animationDelay: `${sticker.delaySec}s`,
            willChange: "transform"
          }}
          className="absolute"
        >
          <StickerGraphic kind={sticker.kind} sizePx={sticker.sizePx} />
        </div>
      ))}
    </div>
  );
}
