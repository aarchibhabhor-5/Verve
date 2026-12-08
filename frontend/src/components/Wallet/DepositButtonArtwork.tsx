'use client';

import React from 'react';

/**
 * Component 1: Mint-teal fanned banknotes / cash peeking out on the right.
 */
export function CashNotesFan() {
  return (
    <svg
      viewBox="0 0 110 110"
      className="w-[74px] h-[74px] pointer-events-none select-none overflow-visible drop-shadow-[0_4px_6px_rgba(28,23,21,0.18)] transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:rotate-3"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cashMintLight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9EDFD2" />
          <stop offset="100%" stopColor="#65BAAB" />
        </linearGradient>
        <linearGradient id="cashMintDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7DC9BA" />
          <stop offset="100%" stopColor="#48998B" />
        </linearGradient>
      </defs>

      {/* Backmost rotated bills */}
      {[18, 8, -2].map((deg, i) => (
        <g key={i} transform={`translate(18, 22) rotate(${deg}, 28, 70)`}>
          <rect
            x="0"
            y="0"
            width="52"
            height="84"
            rx="4"
            fill={i % 2 === 0 ? 'url(#cashMintDark)' : 'url(#cashMintLight)'}
            stroke="#2E7D6F"
            strokeWidth="1.4"
          />
          <rect
            x="5"
            y="5"
            width="42"
            height="74"
            rx="2"
            fill="none"
            stroke="#2E7D6F"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <circle cx="26" cy="30" r="8" fill="#2E7D6F" fillOpacity="0.22" />
        </g>
      ))}

      {/* Frontmost prominent crisp bill */}
      <g transform="translate(8, 12) rotate(-14, 28, 70)">
        <rect
          x="0"
          y="0"
          width="54"
          height="86"
          rx="4"
          fill="url(#cashMintLight)"
          stroke="#276F63"
          strokeWidth="1.5"
        />
        <rect
          x="5"
          y="5"
          width="44"
          height="76"
          rx="2"
          fill="none"
          stroke="#276F63"
          strokeOpacity="0.45"
          strokeWidth="1.1"
        />
        <circle cx="27" cy="28" r="9" fill="#276F63" fillOpacity="0.22" />
        <circle cx="27" cy="54" r="6" fill="#276F63" fillOpacity="0.16" />
      </g>
    </svg>
  );
}

/**
 * Component 2: Layered pastel-pink wallet card stack with curved white pages underneath.
 */
export function PinkWalletCard() {
  return (
    <svg
      viewBox="0 0 130 112"
      className="w-[88px] h-[76px] pointer-events-none select-none overflow-visible drop-shadow-[0_6px_10px_rgba(94,16,21,0.22)] transition-transform duration-300 ease-out group-hover:-translate-y-1"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pinkCoverGrad" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#F48BB5" />
          <stop offset="65%" stopColor="#EB6E9F" />
          <stop offset="100%" stopColor="#CE4B80" />
        </linearGradient>
        <linearGradient id="pinkSpineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FCE7F1" />
          <stop offset="100%" stopColor="#F5D3E3" />
        </linearGradient>
      </defs>

      {/* Bottom dark pink back cover edge */}
      <path
        d="M 22 92 L 94 92 Q 112 92 114 70 L 116 20 L 112 20 L 108 74 Q 106 88 88 88 L 20 88 Z"
        fill="#B63F6E"
      />

      {/* Layered cream/white inner pages/cards peeking on bottom-right */}
      <path
        d="M 22 86 L 90 86 Q 108 86 111 66 L 113 18 L 108 18 L 105 66 Q 103 82 86 82 L 20 82 Z"
        fill="#DFD4D8"
      />
      <path
        d="M 18 82 L 88 82 Q 105 82 108 62 L 110 15 L 105 15 L 102 62 Q 100 78 84 78 L 16 78 Z"
        fill="#FAF4F6"
      />

      {/* Main curved pink card front */}
      <path
        d="M 18 14 L 108 14 L 104 64 Q 102 79 86 79 L 12 79 Q 4 79 6 66 L 12 24 Q 14 14 18 14 Z"
        fill="url(#pinkCoverGrad)"
      />

      {/* Top pale-pink band */}
      <path
        d="M 16 14 L 108 14 L 107 28 L 12 28 L 14 19 Q 15 14 16 14 Z"
        fill="url(#pinkSpineGrad)"
      />

      {/* White circle emblem top-right */}
      <circle cx="91" cy="40" r="7.5" fill="#F8F3F5" />

      {/* White strip detail bottom-left */}
      <rect x="16" y="64" width="38" height="5.5" rx="2.75" fill="#F8F3F5" />
    </svg>
  );
}

/**
 * Component 3: Three beveled 3D gold coins floating on the upper-left.
 */
export function FloatingCoins() {
  return (
    <svg
      viewBox="0 0 96 104"
      className="w-[66px] h-[72px] pointer-events-none select-none overflow-visible drop-shadow-[0_4px_6px_rgba(140,88,24,0.28)] transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:-translate-x-0.5"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="coinFaceGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBE29D" />
          <stop offset="55%" stopColor="#E6B86A" />
          <stop offset="100%" stopColor="#CB9340" />
        </linearGradient>
        <linearGradient id="coinRimGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#B8732A" />
          <stop offset="100%" stopColor="#7C4716" />
        </linearGradient>
      </defs>

      {/* Top coin */}
      <g transform="translate(36, 4) rotate(-8)">
        <ellipse cx="18" cy="21" rx="16" ry="15" fill="url(#coinRimGrad)" />
        <ellipse cx="17" cy="17" rx="15.5" ry="14.5" fill="url(#coinFaceGrad)" stroke="#FFF0BE" strokeWidth="1" />
        <ellipse cx="17" cy="17" rx="10.5" ry="9.8" fill="none" stroke="#B67A2C" strokeOpacity="0.65" strokeWidth="1.4" />
      </g>

      {/* Middle-left tilted coin */}
      <g transform="translate(2, 34) rotate(-28, 17, 17)">
        <ellipse cx="20" cy="19" rx="12" ry="16" fill="url(#coinRimGrad)" />
        <ellipse cx="16" cy="17" rx="11.5" ry="15.5" fill="url(#coinFaceGrad)" stroke="#FFF0BE" strokeWidth="1" />
        <ellipse cx="16" cy="17" rx="7.5" ry="10.5" fill="none" stroke="#B67A2C" strokeOpacity="0.65" strokeWidth="1.3" />
      </g>

      {/* Lower coin near card */}
      <g transform="translate(32, 56)">
        <ellipse cx="19" cy="21" rx="17" ry="17" fill="url(#coinRimGrad)" />
        <ellipse cx="17" cy="18" rx="16.5" ry="16.5" fill="url(#coinFaceGrad)" stroke="#FFF0BE" strokeWidth="1" />
        <ellipse cx="17" cy="18" rx="11.5" ry="11.5" fill="none" stroke="#B67A2C" strokeOpacity="0.65" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

/**
 * Composes the three separate components cleanly on top of the Deposit button.
 */
export default function DepositButtonArtwork() {
  return (
    <div className="relative isolate w-[138px] h-[84px] pointer-events-none select-none mb-2.5 z-10">
      {/* Cash fan peeking right */}
      <div className="absolute right-0 top-0 z-10">
        <CashNotesFan />
      </div>

      {/* Pink layered card center */}
      <div className="absolute left-5 top-2 z-20">
        <PinkWalletCard />
      </div>

      {/* Three floating gold coins upper-left */}
      <div className="absolute left-0 -top-1 z-30">
        <FloatingCoins />
      </div>
    </div>
  );
}
