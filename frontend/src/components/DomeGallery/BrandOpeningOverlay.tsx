'use client';

import React, { useState, useEffect } from 'react';
import RandomBoxesGallery from './RandomBoxesGallery';
import TextPressure from '../TextPressure/TextPressure';

interface BrandOpeningOverlayProps {
  onComplete?: () => void;
}

export default function BrandOpeningOverlay({ onComplete }: BrandOpeningOverlayProps) {
  const [mounted, setMounted] = useState(false);
  const [boxesActive, setBoxesActive] = useState(false);
  const [textBlurred, setTextBlurred] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    setMounted(true);

    // 1. After 1.2s, boxes start appearing softly and slowly across the screen
    const t1 = setTimeout(() => {
      setBoxesActive(true);
    }, 1200);

    // 2. While boxes appear, text starts blurring and fading
    const t2 = setTimeout(() => {
      setTextBlurred(true);
    }, 1600);

    // 3. Boxes finish completely filling the page around ~5.4s.
    // Hold the full page of boxes for ~1.4s, then fade the entire page out at once!
    const t3 = setTimeout(() => {
      handleFinish();
    }, 6800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  const handleFinish = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsDone(true);
      onComplete?.();
    }, 800);
  };

  if (!mounted || isDone) {
    return null;
  }

  return (
    <div
      className={`fixed inset-0 z-[999999] bg-[#FFFDF9] flex flex-col items-center justify-center transition-opacity duration-700 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onClick={handleFinish}
    >
      {/* ========================================================
          RANDOM BOXES LAYER
          Boxes appear randomly from any place and completely fill page
          ======================================================== */}
      {boxesActive && (
        <div className="absolute inset-0 w-full h-full z-10 pointer-events-none">
          <RandomBoxesGallery active={boxesActive} />
        </div>
      )}

      {/* ========================================================
          TEXT PRESSURE LAYER
          "Scale creators with certainty" in Verve Burgundy
          Blurs and dissolves as boxes fill the screen
          ======================================================== */}
      <div
        className={`w-full max-w-6xl px-6 sm:px-12 flex flex-col items-center justify-center relative z-20 pointer-events-none transition-all duration-[1800ms] ease-in-out ${
          textBlurred
            ? 'opacity-0 filter blur-xl scale-95'
            : 'opacity-100 filter blur-none scale-100'
        }`}
      >
        <div className="relative w-full h-[180px] sm:h-[240px] md:h-[280px] flex items-center justify-center">
          <TextPressure
            text="Scale creators with certainty"
            flex={true}
            alpha={false}
            stroke={false}
            width={true}
            weight={true}
            italic={true}
            radius={0.45}
            smoothing={0.5}
            idle="wave"
            idleSpeed={1.1}
            clickRipple={true}
            textColor="#5E1015"
            pressureColor="#881A20"
            minFontSize={36}
            textTransform="uppercase"
          />
        </div>
      </div>
    </div>
  );
}
