'use client';

import React from 'react';

/**
 * Component 1: Angled isometric debit/credit card in matching light green & red palette.
 */
export function IsometricBankCard() {
  return (
    <svg
      viewBox="0 0 180 120"
      className="w-[130px] sm:w-[144px] h-auto pointer-events-none select-none overflow-visible drop-shadow-[0_10px_14px_rgba(23,48,32,0.18)] transition-transform duration-300 ease-out group-hover:-translate-x-1.5 group-hover:-translate-y-1"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="isoCardFace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4FBF6" />
          <stop offset="60%" stopColor="#DCF1E4" />
          <stop offset="100%" stopColor="#B8E0C8" />
        </linearGradient>
        <linearGradient id="isoCardStripe" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#C9414C" />
          <stop offset="100%" stopColor="#7E161E" />
        </linearGradient>
      </defs>

      {/* Isometric card thickness rim */}
      <path
        d="M 14 60 Q 12 64 16 67 L 106 113 Q 112 116 118 112 L 166 74 Q 169 71 167 66 L 167 61 L 15 55 Z"
        fill="#6BA882"
      />

      {/* Top isometric surface of the bank card */}
      <path
        d="M 64 14 Q 70 10 76 13 L 163 58 Q 169 61 164 66 L 118 104 Q 112 108 106 105 L 18 59 Q 12 56 17 51 Z"
        fill="url(#isoCardFace)"
        stroke="#3E8258"
        strokeWidth="1.2"
      />

      {/* Red magnetic/accent stripe */}
      <path
        d="M 45 28.5 L 58 18.5 L 150 65.5 L 137 76 Z"
        fill="url(#isoCardStripe)"
      />

      {/* Masked card number bars */}
      <g fill="#599A72">
        <polygon points="35,55.5 45,60.5 42,63 32,58" />
        <polygon points="48,62 58,67 55,69.5 45,64.5" />
        <polygon points="61,68.5 71,73.5 68,76 58,71" />
        <polygon points="74,75 84,80 81,82.5 71,77.5" />
      </g>

      {/* Two overlapping isometric scheme circles in red */}
      <g transform="translate(108, 86) rotate(-25) scale(1, 0.58)">
        <circle cx="-7" cy="0" r="10.5" fill="#D14954" />
        <circle cx="5" cy="0" r="10.5" fill="#821821" fillOpacity="0.88" />
      </g>
    </svg>
  );
}

/**
 * Component 2: Standing 3D beveled gold coin with embossed "$" emblem.
 */
export function StandingDollarCoin() {
  return (
    <svg
      viewBox="0 0 92 104"
      className="w-[64px] sm:w-[72px] h-auto pointer-events-none select-none overflow-visible drop-shadow-[0_10px_14px_rgba(124,71,22,0.28)] transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-105"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="isoCoinSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5A623" />
          <stop offset="55%" stopColor="#DE8611" />
          <stop offset="100%" stopColor="#A95804" />
        </linearGradient>
        <linearGradient id="isoCoinFace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE17D" />
          <stop offset="55%" stopColor="#F8B535" />
          <stop offset="100%" stopColor="#DF8B14" />
        </linearGradient>
      </defs>

      {/* Coin thickness/extruded rim */}
      <ellipse cx="49" cy="51" rx="31" ry="37" fill="url(#isoCoinSide)" />
      <path
        d="M 54 15 C 72 19, 80 38, 79 56 C 78 73, 66 86, 52 87"
        fill="none"
        stroke="#FFE79E"
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />

      {/* Coin front face */}
      <ellipse
        cx="41"
        cy="51"
        rx="30"
        ry="36.5"
        fill="url(#isoCoinFace)"
        stroke="#B86B09"
        strokeWidth="1.2"
      />

      {/* Recessed inner ring */}
      <ellipse
        cx="41"
        cy="51"
        rx="23"
        ry="28.5"
        fill="#F2A01F"
        stroke="#FFE8A3"
        strokeOpacity="0.75"
        strokeWidth="1.3"
      />

      {/* Embossed "$" symbol */}
      <text
        x="41"
        y="62"
        textAnchor="middle"
        transform="skewY(-6) translate(0, 4)"
        fill="#FFE082"
        stroke="#B86B09"
        strokeWidth="0.9"
        fontSize="36"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        $
      </text>
    </svg>
  );
}

/**
 * Helper: Maps normalized page coordinates (a along spine [0..1], b across page [0..1])
 * into SVG polygon points so every ledger bar aligns strictly along the open passbook pages.
 */
function makePassbookBar(
  originX: number,
  originY: number,
  uX: number,
  uY: number,
  vX: number,
  vY: number,
  a0: number,
  a1: number,
  b0: number,
  b1: number
): string {
  const pt = (a: number, b: number) =>
    `${(originX + a * uX + b * vX).toFixed(1)},${(originY + a * uY + b * vY).toFixed(1)}`;
  return `${pt(a0, b0)} ${pt(a1, b0)} ${pt(a1, b1)} ${pt(a0, b1)}`;
}

/**
 * Component 3: Open bank-passbook ledger in light green & red, matching the rounded upright+flat
 * passbook silhouette with every page leaf joined strictly to the same central hinge axis.
 */
export function OpenIsometricLedger() {
  // Single shared spine axis: S0=(104, 124) -> S1=(242, 190), V_spine=(138, 66)
  const s0x = 104;
  const s0y = 124;
  const spX = 138;
  const spY = 66;

  // Front upright page leans slightly open upward: V_up=(8, -94)
  const upX = 8;
  const upY = -94;

  // Lower flat page extends down-left from the SAME spine axis: V_out=(-80, 46)
  const outX = -80;
  const outY = 46;

  // 8 crisp rows matching the passbook's 3 bold bar columns + 2 text columns
  const rows = [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <svg
      viewBox="0 0 286 248"
      className="w-[214px] sm:w-[244px] h-auto pointer-events-none select-none overflow-visible drop-shadow-[0_14px_20px_rgba(23,48,32,0.22)] transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:-translate-y-0.5"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="passbookRedCover" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D6525D" />
          <stop offset="55%" stopColor="#AE2B36" />
          <stop offset="100%" stopColor="#7C151E" />
        </linearGradient>
        <linearGradient id="passbookTopMint" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DFF5E7" />
          <stop offset="55%" stopColor="#BCE8CD" />
          <stop offset="100%" stopColor="#92D1AC" />
        </linearGradient>
        <linearGradient id="passbookBotMint" x1="0" y1="0" x2="1" y2="0.8">
          <stop offset="0%" stopColor="#EEFAF2" />
          <stop offset="58%" stopColor="#CDEFD9" />
          <stop offset="100%" stopColor="#A6DCBA" />
        </linearGradient>
        <linearGradient id="passbookCreaseShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38754F" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38754F" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Red outer passbook cover/back leaf converging cleanly onto the EXACT SAME S0 -> S1 axis */}
      <path
        d="M 104 124 L 122 33 Q 125 18 140 25 L 254 79 Q 268 86 265 101 L 242 190 Z"
        fill="url(#passbookRedCover)"
        stroke="#6B121A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Front upright light-green passbook sheet joined directly to S0 -> S1 */}
      <path
        d="M 104 124 L 111 43 Q 112 28 127 35 L 236 87 Q 250 94 248 109 L 242 190 Z"
        fill="url(#passbookTopMint)"
        stroke="#45875E"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Crisp white + red ledger entry bars aligned on upright light-green sheet */}
      <g>
        {rows.map((r) => {
          const b0 = 0.83 - r * 0.088;
          const b1 = b0 - 0.036;
          const isAccentRow = r === 0;
          return (
            <g key={`pb-up-${r}`}>
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, upX, upY, 0.08, 0.21, b0, b1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.9' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, upX, upY, 0.25, 0.37, b0, b1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.9' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, upX, upY, 0.41, 0.50, b0, b1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.9' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, upX, upY, 0.58, 0.71, b0 - 0.005, b1 + 0.012)}
                fill="#FFFFFF"
                fillOpacity="0.82"
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, upX, upY, 0.75, 0.91, b0 - 0.005, b1 + 0.012)}
                fill="#FFFFFF"
                fillOpacity="0.82"
              />
            </g>
          );
        })}
      </g>

      {/* Lower flat open light-green passbook sheet extending cleanly from S0 -> S1 */}
      <path
        d="M 104 124 L 242 190 L 175 228 Q 163 235 151 229 L 33 173 Q 21 167 33 160 Z"
        fill="url(#passbookBotMint)"
        stroke="#45875E"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Soft crease shadow along the hinge fold */}
      <polygon
        points="104,124 242,190 227,199 89,133"
        fill="url(#passbookCreaseShade)"
      />

      {/* Single shared spine hinge axis */}
      <line
        x1={s0x}
        y1={s0y}
        x2={s0x + spX}
        y2={s0y + spY}
        stroke="#356B49"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Crisp white + red ledger entry bars aligned on flat light-green sheet */}
      <g>
        {rows.map((r) => {
          const c0 = 0.14 + r * 0.092;
          const c1 = c0 + 0.042;
          const isAccentRow = r === 7;
          return (
            <g key={`pb-bot-${r}`}>
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, outX, outY, 0.08, 0.21, c0, c1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.88' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, outX, outY, 0.25, 0.37, c0, c1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.88' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, outX, outY, 0.41, 0.50, c0, c1)}
                fill={isAccentRow ? '#B92E3A' : '#FFFFFF'}
                fillOpacity={isAccentRow ? '0.88' : '0.96'}
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, outX, outY, 0.58, 0.71, c0 + 0.008, c1 - 0.014)}
                fill="#FFFFFF"
                fillOpacity="0.84"
              />
              <polygon
                points={makePassbookBar(s0x, s0y, spX, spY, outX, outY, 0.75, 0.91, c0 + 0.008, c1 - 0.014)}
                fill="#FFFFFF"
                fillOpacity="0.84"
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/**
 * Composes the 3 isometric finance components (bank card, standing gold coin,
 * and open passbook ledger) transparently between card sections.
 */
export default function LedgerBridgeArtwork() {
  return (
    <div
      className="group relative isolate z-0 flex items-center justify-center py-1 select-none"
      aria-label="Escrow card, coin, and open passbook ledger illustration"
    >
      <div className="relative w-[280px] sm:w-[316px] h-[176px] sm:h-[202px]">
        {/* Component 1: Light-green & red isometric bank card */}
        <div className="absolute left-1 sm:left-2 top-6 z-10">
          <IsometricBankCard />
        </div>

        {/* Component 2: Standing gold "$" coin */}
        <div className="absolute left-[54px] sm:left-[62px] bottom-3.5 z-30">
          <StandingDollarCoin />
        </div>

        {/* Component 3: Rounded passbook ledger joined on one shared spine axis in light green & red */}
        <div className="absolute right-0 top-0 z-20">
          <OpenIsometricLedger />
        </div>
      </div>
    </div>
  );
}
