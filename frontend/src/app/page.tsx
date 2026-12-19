"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Lenis from "lenis";
import {
  CheckCircle2,
  ArrowRight,
  Play,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ArrowDown,
  Building2,
  X,
} from "lucide-react";

export default function LandingPage() {
  // Preloader State
  const [loadPercent, setLoadPercent] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeSticker, setActiveSticker] = useState(0);
  const [rolePromptOpen, setRolePromptOpen] = useState(false);

  // Simulator State
  const [campaignBudget, setCampaignBudget] = useState(60000);
  const [creatorSlots, setCreatorSlots] = useState(3);
  const [compensationType, setCompensationType] = useState<"FIXED" | "AFFILIATE_CPC">("FIXED");
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationDay, setSimulationDay] = useState(0);
  const [simulateBreach, setSimulateBreach] = useState(false);

  // Calculations
  const payoutPerCreator = Math.floor(campaignBudget / creatorSlots);
  const lockedEscrow = campaignBudget;
  const tdsDeduction = Math.round(payoutPerCreator * 0.1);
  const netCreatorPayout = payoutPerCreator - tdsDeduction;

  // 1. OPENING COUNTER & CURTAIN REVEAL
  useEffect(() => {
    const interval = setInterval(() => {
      setLoadPercent((prev) => {
        const next = prev + Math.floor(Math.random() * 8) + 5;
        if (next >= 100) {
          clearInterval(interval);
          setTimeout(() => setIsLoaded(true), 300);
          return 100;
        }
        return next;
      });
    }, 45);
    return () => clearInterval(interval);
  }, []);

  // Center retro die-cut sticker cycling animation
  useEffect(() => {
    if (isLoaded) return;
    const stickerTimer = setInterval(() => {
      setActiveSticker((prev) => (prev + 1) % 6);
    }, 140);
    return () => clearInterval(stickerTimer);
  }, [isLoaded]);

  // Refs for Scroll Tracks & Sticky Sections
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const forestTrackRef = useRef<HTMLDivElement | null>(null);
  const forestSectionRef = useRef<HTMLElement | null>(null);
  const calcSectionRef = useRef<HTMLElement | null>(null);
  const trailContainerRef = useRef<HTMLDivElement | null>(null);
  const lastTrailPosRef = useRef<{ x: number; y: number } | null>(null);
  const trailCycleRef = useRef(0);

  useEffect(() => {
    const heroEl = heroSectionRef.current;
    const containerEl = trailContainerRef.current;
    if (!heroEl || !containerEl) return;

    const TRAIL_STICKERS = [
      // 0: Peace Sign Hand (3D skin tone with gold ring)
      `<img src="/peace_emoji.png" alt="Peace" style="height: 44px; width: auto; max-height: 44px; object-fit: contain; filter: drop-shadow(0 10px 20px rgba(0,0,0,0.5)); pointer-events: none; user-select: none;" />`,
      // 1: Retro Smiley Face
      `<svg style="width: 40px; height: 40px; filter: drop-shadow(0 8px 16px rgba(0,0,0,0.45)); pointer-events: none; user-select: none;" viewBox="0 0 100 100" fill="none">
        <circle cx="50" cy="50" r="46" fill="white" stroke="#1C1715" stroke-width="5" />
        <circle cx="50" cy="50" r="38" fill="#FFD028" stroke="#1C1715" stroke-width="3" />
        <ellipse cx="38" cy="42" rx="4.5" ry="7" fill="#1C1715" />
        <ellipse cx="62" cy="42" rx="4.5" ry="7" fill="#1C1715" />
        <path d="M34 56 C38 68 62 68 66 56" stroke="#1C1715" stroke-width="4.5" stroke-linecap="round" fill="none" />
      </svg>`,
      // 2: Retro Floral Coffee Mug
      `<img src="/sticker_mug.png" alt="Coffee Mug" style="height: 42px; width: auto; max-height: 42px; object-fit: contain; filter: drop-shadow(0 10px 20px rgba(0,0,0,0.5)); pointer-events: none; user-select: none;" />`,
      // 3: Retro Apple Laptop
      `<img src="/sticker_laptop.png" alt="Apple Laptop" style="height: 36px; width: auto; max-height: 36px; object-fit: contain; filter: drop-shadow(0 10px 20px rgba(0,0,0,0.5)); pointer-events: none; user-select: none;" />`,
      // 4: Vector Pen Nib
      `<img src="/sticker_pen.png" alt="Pen Nib" style="height: 42px; width: auto; max-height: 42px; object-fit: contain; filter: drop-shadow(0 10px 20px rgba(0,0,0,0.5)); pointer-events: none; user-select: none;" />`,
      // 5: Sparkle Diamond (White Border, Gold Center)
      `<svg style="width: 32px; height: 32px; filter: drop-shadow(0 8px 16px rgba(0,0,0,0.45)); pointer-events: none; user-select: none;" viewBox="0 0 100 100" fill="none">
        <path d="M50 8 C50 32 68 50 92 50 C68 50 50 68 50 92 C50 68 32 50 8 50 C32 50 50 32 50 8 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="6" stroke-linejoin="round" />
        <path d="M50 16 C50 36 64 50 84 50 C64 50 50 64 50 84 C50 64 36 50 16 50 C36 50 50 36 50 16 Z" fill="#EAA023" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round" />
        <circle cx="50" cy="50" r="4.5" fill="#FFFFFF" />
      </svg>`
    ];

    const spawnSticker = (clientX: number, clientY: number) => {
      const rect = containerEl.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const idx = trailCycleRef.current;
      trailCycleRef.current = (trailCycleRef.current + 1) % TRAIL_STICKERS.length;

      const rot = (Math.random() * 32 - 16).toFixed(1);
      const el = document.createElement("div");
      el.style.position = "absolute";
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.pointerEvents = "none";
      el.style.userSelect = "none";
      el.style.zIndex = "25";
      el.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(0.35)`;
      el.style.opacity = "0";
      el.style.transition = "transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease-out";
      el.innerHTML = TRAIL_STICKERS[idx];

      containerEl.appendChild(el);

      requestAnimationFrame(() => {
        el.style.opacity = "1";
        el.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(1)`;
      });

      setTimeout(() => {
        el.style.transition = "transform 0.45s ease-in, opacity 0.4s ease-in";
        el.style.opacity = "0";
        el.style.transform = `translate(-50%, calc(-50% + 18px)) rotate(${rot}deg) scale(0.5)`;
      }, 900);

      setTimeout(() => {
        if (el.parentNode === containerEl) {
          containerEl.removeChild(el);
        }
      }, 1400);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!lastTrailPosRef.current) {
        lastTrailPosRef.current = { x: e.clientX, y: e.clientY };
        spawnSticker(e.clientX, e.clientY);
        return;
      }
      const dist = Math.hypot(
        e.clientX - lastTrailPosRef.current.x,
        e.clientY - lastTrailPosRef.current.y
      );
      if (dist >= 38) {
        lastTrailPosRef.current = { x: e.clientX, y: e.clientY };
        spawnSticker(e.clientX, e.clientY);
      }
    };

    heroEl.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      heroEl.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  // Smooth Lenis inertial scrolling & scroll-driven stacking card animation
  useEffect(() => {
    const heroEl = heroSectionRef.current;
    const forestEl = forestSectionRef.current;
    const calcEl = calcSectionRef.current;
    if (!heroEl) return;

    // Hermite smoothstep easing for silky acceleration and deceleration
    const smoothstep = (t: number) => t * t * (3 - 2 * t);

    const updateScrollAnimation = (currentScrollY: number) => {
      const scrollY = typeof currentScrollY === "number" ? currentScrollY : window.scrollY;
      const windowH = window.innerHeight || 800;

      const track1H = heroTrackRef.current?.offsetHeight || windowH * 1.5;
      const track2H = forestTrackRef.current?.offsetHeight || windowH * 1.5;

      // Space before transition starts in Section 1 (Red)
      const space1 = Math.max(0, track1H - windowH);

      // 1. Red Screen (Hero)
      if (scrollY <= space1) {
        // Pure resting space before overlap begins
        heroEl.style.transform = "scale3d(1, 1, 1)";
        heroEl.style.filter = "brightness(1) blur(0px)";
        heroEl.style.borderTopLeftRadius = "0px";
        heroEl.style.borderTopRightRadius = "0px";
        heroEl.style.borderBottomLeftRadius = "0px";
        heroEl.style.borderBottomRightRadius = "0px";
        heroEl.style.visibility = "visible";
      } else if (scrollY < track1H) {
        // Depth Carousel transition 1: Red card recedes into depth as Green approaches
        const rawP1 = Math.min(1, Math.max(0, (scrollY - space1) / windowH));
        const p1 = smoothstep(rawP1);
        const scale1 = (1 - p1 * 0.08).toFixed(4);
        const brightness1 = (1 - p1 * 0.26).toFixed(3);
        const blur1 = (p1 * 3.5).toFixed(2);
        const r1 = Math.round(p1 * 44);

        heroEl.style.transform = `scale3d(${scale1}, ${scale1}, 1)`;
        heroEl.style.filter = `brightness(${brightness1}) blur(${blur1}px)`;
        heroEl.style.borderTopLeftRadius = `${r1}px`;
        heroEl.style.borderTopRightRadius = `${r1}px`;
        heroEl.style.borderBottomLeftRadius = `${r1}px`;
        heroEl.style.borderBottomRightRadius = `${r1}px`;
        heroEl.style.visibility = "visible";
      } else {
        // Fully covered by Green
        heroEl.style.visibility = "hidden";
      }

      // 2. Forest section (Green)
      if (forestEl) {
        const transition2Start = track1H + Math.max(0, track2H - windowH);

        if (scrollY < track1H) {
          // Entering over Red: rounded top corners and clear filter
          forestEl.style.transform = "translate3d(0, 0, 0)";
          forestEl.style.filter = "brightness(1) blur(0px)";
          forestEl.style.borderTopLeftRadius = "44px";
          forestEl.style.borderTopRightRadius = "44px";
          forestEl.style.borderBottomLeftRadius = "0px";
          forestEl.style.borderBottomRightRadius = "0px";
          forestEl.style.visibility = "visible";
        } else if (scrollY <= transition2Start) {
          // Resting space in Section 2 before Section 3 transition starts
          forestEl.style.transform = "translate3d(0, 0, 0)";
          forestEl.style.filter = "brightness(1) blur(0px)";
          forestEl.style.borderTopLeftRadius = "0px";
          forestEl.style.borderTopRightRadius = "0px";
          forestEl.style.borderBottomLeftRadius = "0px";
          forestEl.style.borderBottomRightRadius = "0px";
          forestEl.style.visibility = "visible";
        } else if (scrollY < track1H + track2H) {
          // Depth Carousel transition 2: Green card recedes into depth as White approaches
          const rawP2 = Math.min(1, Math.max(0, (scrollY - transition2Start) / windowH));
          const p2 = smoothstep(rawP2);
          const scale2 = (1 - p2 * 0.08).toFixed(4);
          const brightness2 = (1 - p2 * 0.26).toFixed(3);
          const blur2 = (p2 * 3.5).toFixed(2);
          const r2 = Math.round(p2 * 44);

          forestEl.style.transform = `scale3d(${scale2}, ${scale2}, 1)`;
          forestEl.style.filter = `brightness(${brightness2}) blur(${blur2}px)`;
          forestEl.style.borderTopLeftRadius = `${r2}px`;
          forestEl.style.borderTopRightRadius = `${r2}px`;
          forestEl.style.borderBottomLeftRadius = `${r2}px`;
          forestEl.style.borderBottomRightRadius = `${r2}px`;
          forestEl.style.visibility = "visible";
        } else {
          // Fully covered by White
          forestEl.style.visibility = "hidden";
        }
      }

      // 3. Calculator section (White/Cream)
      if (calcEl) {
        calcEl.style.borderTopLeftRadius = "44px";
        calcEl.style.borderTopRightRadius = "44px";
      }
    };

    // Initialize Lenis for premium 60-120fps smooth scrolling
    let lenis: Lenis | null = null;
    let rafId: number;

    try {
      lenis = new Lenis({
        duration: 1.2,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      lenis.on("scroll", (e: { scroll: number }) => {
        updateScrollAnimation(e.scroll);
      });

      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    } catch (e) {
      console.warn("Lenis fallback to native scroll", e);
    }

    // Fallback native scroll listener
    const handleNativeScroll = () => {
      if (!lenis) {
        updateScrollAnimation(window.scrollY);
      }
    };

    window.addEventListener("scroll", handleNativeScroll, { passive: true });
    updateScrollAnimation(window.scrollY);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (lenis) lenis.destroy();
      window.removeEventListener("scroll", handleNativeScroll);
    };
  }, []);

  // Verification Simulation Effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isSimulating) {
      if (simulationDay === 0) {
        timer = setTimeout(() => setSimulationDay(1), 900);
      } else if (simulationDay === 1) {
        timer = setTimeout(() => {
          if (simulateBreach) {
            setSimulationDay(-1);
            setIsSimulating(false);
          } else {
            setSimulationDay(2);
          }
        }, 1200);
      } else if (simulationDay === 2) {
        timer = setTimeout(() => {
          setSimulationDay(3);
          setIsSimulating(false);
        }, 1200);
      }
    }
    return () => clearTimeout(timer);
  }, [isSimulating, simulationDay, simulateBreach]);

  const handleStartSimulation = (breachMode: boolean = false) => {
    setSimulateBreach(breachMode);
    setSimulationDay(0);
    setIsSimulating(true);
  };

  const handleResetSimulation = () => {
    setIsSimulating(false);
    setSimulationDay(0);
    setSimulateBreach(false);
  };

  return (
    <div className="min-h-screen bg-[#173020] text-[#FAF6EE] font-sans selection:bg-[#EAA023] selection:text-[#1C1715] flex flex-col">
      {/* ========================================================
          OPENING ANIMATION PRELOADER CURTAIN
          ======================================================== */}
      <div
        className={`fixed inset-0 z-[999999] bg-[#881A20] flex flex-col justify-between p-8 sm:p-12 transition-transform duration-700 ease-[cubic-bezier(0.77,0,0.175,1)] ${isLoaded ? "-translate-y-full pointer-events-none" : "translate-y-0"
          }`}
      >
        <div className="flex justify-between items-center text-xs font-mono font-bold tracking-wider">
          <span className="text-[#EAA023]">VERVE PROTOCOL v1.0</span>
          <span>©2026</span>
        </div>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-100">
            {activeSticker === 0 && (
              <img
                src="/peace_emoji.png"
                alt="Skin tone Peace Sign Hand Emoji with Gold Ring"
                className="h-12 sm:h-[52px] w-auto max-h-12 sm:max-h-[52px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none pointer-events-none transform -rotate-3"
              />
            )}
            {activeSticker === 1 && (
              <svg
                className="w-10 sm:w-11 h-10 sm:h-11 drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none transform rotate-3"
                viewBox="0 0 100 100"
                fill="none"
              >
                <circle cx="50" cy="50" r="46" fill="white" stroke="#1C1715" strokeWidth="5" />
                <circle cx="50" cy="50" r="38" fill="#FFD028" stroke="#1C1715" strokeWidth="3" />
                <ellipse cx="38" cy="42" rx="4.5" ry="7" fill="#1C1715" />
                <ellipse cx="62" cy="42" rx="4.5" ry="7" fill="#1C1715" />
                <path d="M34 56 C38 68 62 68 66 56" stroke="#1C1715" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              </svg>
            )}
            {activeSticker === 2 && (
              <img
                src="/sticker_mug.png"
                alt="Retro Floral Coffee Mug Sticker"
                className="h-10 sm:h-11 w-auto max-h-10 sm:max-h-11 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none pointer-events-none transform -rotate-6"
              />
            )}
            {activeSticker === 3 && (
              <img
                src="/sticker_laptop.png"
                alt="Retro Apple Laptop Sticker"
                className="h-8 sm:h-[34px] w-auto max-h-8 sm:max-h-[34px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none pointer-events-none transform rotate-4"
              />
            )}
            {activeSticker === 4 && (
              <img
                src="/sticker_pen.png"
                alt="Vector Pen Nib Sticker"
                className="h-12 sm:h-[52px] w-auto max-h-12 sm:max-h-[52px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none pointer-events-none transform rotate-6"
              />
            )}
            {activeSticker === 5 && (
              <svg
                className="w-9 sm:w-10 h-9 sm:h-10 drop-shadow-[0_3px_6px_rgba(0,0,0,0.22)] select-none transform -rotate-3"
                viewBox="0 0 100 100"
                fill="none"
              >
                <path d="M50 8 C50 32 68 50 92 50 C68 50 50 68 50 92 C50 68 32 50 8 50 C32 50 50 32 50 8 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" strokeLinejoin="round" />
                <path d="M50 16 C50 36 64 50 84 50 C64 50 50 64 50 84 C50 64 36 50 16 50 C36 50 50 36 50 16 Z" fill="#EAA023" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
                <circle cx="50" cy="50" r="4.5" fill="#FFFFFF" />
              </svg>
            )}
          </div>
        </div>

        <div>
          <div className="font-bebas text-7xl sm:text-9xl text-[#EAA023] leading-none">
            {String(loadPercent).padStart(3, "0")}%
          </div>
          <div className="text-xs font-mono tracking-widest text-[#FAF6EE]/80">
            LOADING INFLUENCER ESCROW ENGINE...
          </div>
        </div>
      </div>

      {/* ========================================================
          SECTION 1 TRACK: HERO (150vh SCROLL TRAVEL)
          ======================================================== */}
      <div ref={heroTrackRef} className="relative w-full h-[150vh]">
        <section
          ref={heroSectionRef}
          className="sticky top-0 z-10 w-full h-screen min-h-[540px] flex flex-col justify-between bg-[#881A20] overflow-hidden select-none pb-2 sm:pb-3 origin-top will-change-transform shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          <header className="relative z-40 w-full px-6 py-2 sm:py-3 flex items-center justify-between text-xs font-mono font-bold tracking-wider text-[#FAF6EE]">
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 group">
                <span className="font-bebas text-2xl tracking-normal text-[#EAA023]">
                  VERVE
                </span>
                <span className="opacity-80">©2026</span>
              </Link>
              <div className="hidden sm:inline-flex items-center gap-1.5 bg-[#FAF6EE]/10 border border-[#FAF6EE]/20 rounded-full px-3 py-1 text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EAA023] animate-pulse"></span>
                <span>D2C · INFLUENCER ESCROW</span>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <nav className="hidden md:flex items-center gap-6 text-[11px] uppercase tracking-widest text-[#FAF6EE]/90">
                <a href="#how-it-works" className="hover:text-[#EAA023] transition-colors">
                  How It Works
                </a>
                <a href="#escrow-demo" className="hover:text-[#EAA023] transition-colors">
                  Escrow Engine
                </a>
                <a href="#video-review" className="hover:text-[#EAA023] transition-colors">
                  Video Studio
                </a>
              </nav>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setRolePromptOpen((prev) => !prev)}
                  className="retro-btn bg-[#EAA023] text-[#1C1715] font-bold text-xs uppercase px-5 py-2 rounded-full border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#D48F19] transition-transform"
                >
                  Let&apos;s Talk
                </button>

                {rolePromptOpen && (
                  <>
                    <div
                      onClick={() => setRolePromptOpen(false)}
                      className="fixed inset-0 z-40"
                    />
                    <div
                      id="lets-talk-popover"
                      className="absolute right-0 top-full mt-2.5 z-50 w-[300px] sm:w-[350px] bg-[#FFFDF9] text-[#1C1715] border-2 border-[#1C1715] rounded-retro-xl p-4 shadow-retro-xl space-y-3 font-sans tracking-normal font-normal text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bricolage font-extrabold text-lg sm:text-xl text-[#1C1715] tracking-tight leading-snug">
                          Are you a Brand or Creator?
                        </h3>
                        <button
                          type="button"
                          onClick={() => setRolePromptOpen(false)}
                          aria-label="Close portal selector"
                          className="p-1 rounded-lg border border-[#1C1715]/25 hover:border-[#1C1715] text-[#453E3B] shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <Link
                          href="/brand/login"
                          onClick={() => setRolePromptOpen(false)}
                          className="retro-btn bg-[#EAA023] text-[#1C1715] font-bold text-xs uppercase px-3 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#D48F19] flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#5E1015]" />
                          <span>I&apos;m a Brand</span>
                          <ArrowRight className="w-3 h-3 text-[#5E1015]" />
                        </Link>

                        <Link
                          href="/creator/login"
                          onClick={() => setRolePromptOpen(false)}
                          className="retro-btn bg-[#881A20] text-[#FAF6EE] font-bold text-xs uppercase px-3 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#6E1318] flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#EAA023]" />
                          <span>I&apos;m a Creator</span>
                          <ArrowRight className="w-3 h-3 text-[#EAA023]" />
                        </Link>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Hero Content: VERVE [STICKER] ESCROW */}
          <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden min-h-0 my-auto py-0">
            {/* Giant Moving Marquee Text Behind Subject */}
            <div className="absolute inset-0 flex items-center overflow-hidden pointer-events-none select-none z-0">
              <div className="animate-hero-marquee flex items-center whitespace-nowrap will-change-transform">
                <span className="font-bebas text-[15vw] sm:text-[17vw] leading-none tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#F5A922] via-[#EAA023] to-[#C97B0E] opacity-95 pr-12 sm:pr-20 drop-shadow-[0_10px_20px_rgba(0,0,0,0.3)]">
                  VERVE ESCROW
                </span>
                <span className="font-bebas text-[15vw] sm:text-[17vw] leading-none tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#F5A922] via-[#EAA023] to-[#C97B0E] opacity-95 pr-12 sm:pr-20 drop-shadow-[0_10px_20px_rgba(0,0,0,0.3)]">
                  VERVE ESCROW
                </span>
                <span className="font-bebas text-[15vw] sm:text-[17vw] leading-none tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#F5A922] via-[#EAA023] to-[#C97B0E] opacity-95 pr-12 sm:pr-20 drop-shadow-[0_10px_20px_rgba(0,0,0,0.3)]">
                  VERVE ESCROW
                </span>
                <span className="font-bebas text-[15vw] sm:text-[17vw] leading-none tracking-tight uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#F5A922] via-[#EAA023] to-[#C97B0E] opacity-95 pr-12 sm:pr-20 drop-shadow-[0_10px_20px_rgba(0,0,0,0.3)]">
                  VERVE ESCROW
                </span>
              </div>
            </div>

            {/* Interactive Emoji Cursor Trail Container */}
            <div
              ref={trailContainerRef}
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
            />

            {/* Center Hero Subject: Creator Cutout */}
            <div className="relative z-10 flex items-center justify-center pointer-events-none select-none max-h-[74vh]">
              <img
                src="/creator.png"
                alt="Creator drinking coffee"
                className="h-[52vh] sm:h-[58vh] md:h-[64vh] max-h-[620px] w-auto object-contain drop-shadow-[0_28px_50px_rgba(0,0,0,0.55)]"
              />
            </div>
          </div>

          {/* Hero Bottom Bar */}
          <div className="relative z-30 max-w-7xl mx-auto px-6 w-full flex flex-col md:flex-row items-center justify-between gap-2.5 sm:gap-6 pt-2 sm:pt-2.5 border-t border-[#FAF6EE]/15">
            <div className="max-w-xl text-center md:text-left">
              <p className="text-xs sm:text-sm font-medium text-[#FAF6EE]/90 leading-relaxed font-sans">
                Where D2C brands fund guaranteed escrow &amp; background workers verify live posts 24/7.
                <span className="text-[#EAA023] font-bold ml-1">Zero ghosting. Zero deleted reels scam.</span>
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-center">
              <Link
                href="/brand/login"
                className="retro-btn bg-[#EAA023] text-[#1C1715] font-bold text-xs uppercase px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#D48F19] flex items-center gap-2"
              >
                <span>I&apos;m a Brand</span>
                <ArrowRight className="w-4 h-4 text-[#881A20]" />
              </Link>
              <Link
                href="/creator/login"
                className="retro-btn bg-[#FAF6EE] text-[#1C1715] font-bold text-xs uppercase px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro hover:bg-[#FFFDF9] flex items-center gap-2"
              >
                <span>I&apos;m a Creator</span>
                <Sparkles className="w-4 h-4 text-[#EAA023]" />
              </Link>
            </div>
          </div>

          <div className="relative z-30 flex justify-center mt-1 mb-2 sm:mb-2.5">
            <a
              href="#forest-showcase"
              className="flex items-center gap-2 text-[11px] font-mono text-[#FAF6EE]/70 hover:text-[#EAA023] transition-colors"
            >
              <span>SCROLL TO EXPLORE ENGINE</span>
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
            </a>
          </div>
        </section>
      </div>

      {/* ========================================================
          SECTION 2 TRACK: FOREST GREEN SHOWCASE (150vh SCROLL TRAVEL)
          ======================================================== */}
      <div ref={forestTrackRef} className="relative w-full h-[150vh]">
        <section
          ref={forestSectionRef}
          id="forest-showcase"
          className="sticky top-0 z-20 w-full h-screen min-h-[540px] py-8 sm:py-12 lg:py-14 flex flex-col justify-center bg-[#173020] text-[#FAF6EE] border-t border-[#FAF6EE]/15 shadow-[0_-30px_70px_rgba(0,0,0,0.7)] overflow-hidden origin-top will-change-transform"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="flex flex-col lg:flex-row items-start justify-between gap-6 mb-6 sm:mb-8 pb-5 sm:pb-6 border-b border-[#FAF6EE]/15">
              <div>
                <div className="inline-flex items-center gap-2 bg-[#EAA023] text-[#1C1715] font-mono font-bold text-xs px-3.5 py-1 rounded-full mb-2.5">
                  <span>SECTION 02 · REAL-TIME VERIFICATION ENGINE</span>
                </div>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-bebas tracking-wide uppercase text-[#FAF6EE] leading-none">
                  Autonomous Escrow &amp; Compliance Workflow
                </h2>
              </div>
              <p className="max-w-md text-xs sm:text-sm text-[#FAF6EE]/80 font-sans leading-relaxed">
                Designed as a complete brand-to-creator flow. Campaign funds stay locked in escrow. Video reviews are frame-accurate. Verification runs continuously via background workers.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div className="bg-[#1E3B27] border-2 border-[#FAF6EE]/20 rounded-retro-xl p-4 sm:p-5 shadow-retro-lg flex flex-col justify-between hover:border-[#EAA023] transition-all">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-2.5">
                    <span className="text-[#EAA023] font-bold">CMP-2026-001</span>
                    <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full">
                      ● ACTIVE
                    </span>
                  </div>
                  <h3 className="font-bebas text-2xl sm:text-3xl tracking-wide uppercase mb-1">
                    Glow Hydration Serum
                  </h3>
                  <p className="text-xs text-[#FAF6EE]/70 font-sans mb-3">
                    D2C Skincare · 5 Slots · 3-Day Live Duration
                  </p>
                </div>
                <div className="bg-[#173020] p-3 sm:p-3.5 rounded-xl border border-[#FAF6EE]/10 font-mono text-[11px] sm:text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Locked Escrow:</span>
                    <span className="font-bold text-[#EAA023]">₹75,000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Verification:</span>
                    <span className="font-bold text-emerald-400">Day 2 of 3 Verified ✓</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#1E3B27] border-2 border-[#FAF6EE]/20 rounded-retro-xl p-4 sm:p-5 shadow-retro-lg flex flex-col justify-between hover:border-[#EAA023] transition-all">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-2.5">
                    <span className="text-[#EAA023] font-bold">CMP-2026-002</span>
                    <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
                      ● DRAFT REVIEW
                    </span>
                  </div>
                  <h3 className="font-bebas text-2xl sm:text-3xl tracking-wide uppercase mb-1">
                    Tranca Heavyweight Hoodie
                  </h3>
                  <p className="text-xs text-[#FAF6EE]/70 font-sans mb-3">
                    Streetwear Apparel · 8 Slots · YouTube Shorts
                  </p>
                </div>
                <div className="bg-[#173020] p-3 sm:p-3.5 rounded-xl border border-[#FAF6EE]/10 font-mono text-[11px] sm:text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Locked Escrow:</span>
                    <span className="font-bold text-[#EAA023]">₹1,20,000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Video Status:</span>
                    <span className="font-bold text-amber-300">Draft v2 Uploaded</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#1E3B27] border-2 border-[#FAF6EE]/20 rounded-retro-xl p-4 sm:p-5 shadow-retro-lg flex flex-col justify-between hover:border-[#EAA023] transition-all">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-2.5">
                    <span className="text-[#EAA023] font-bold">CMP-2026-003</span>
                    <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 px-2.5 py-0.5 rounded-full">
                      ● SETTLED
                    </span>
                  </div>
                  <h3 className="font-bebas text-2xl sm:text-3xl tracking-wide uppercase mb-1">
                    HyperVolt Energy Crunch
                  </h3>
                  <p className="text-xs text-[#FAF6EE]/70 font-sans mb-3">
                    Healthy Snacking · 4 Creators · Instagram Reels
                  </p>
                </div>
                <div className="bg-[#173020] p-3 sm:p-3.5 rounded-xl border border-[#FAF6EE]/10 font-mono text-[11px] sm:text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Released Payout:</span>
                    <span className="font-bold text-emerald-400">₹60,000 Paid via UPI</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#FAF6EE]/60">Attribution Clicks:</span>
                    <span className="font-bold text-[#FAF6EE]">12,410 unique (p95 18ms)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ========================================================
          SECTION 3: INTERACTIVE ESCROW & VERIFICATION SIMULATOR
          ======================================================== */}
      <section
        ref={calcSectionRef}
        id="escrow-demo"
        className="relative z-30 w-full py-20 sm:py-28 bg-[#FAF6EE] text-[#1C1715] border-t-2 border-[#1C1715] rounded-t-[2.5rem] sm:rounded-t-[3.5rem] rounded-b-none shadow-[0_-30px_70px_rgba(0,0,0,0.7)] overflow-hidden origin-top will-change-transform"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-start justify-between gap-12">
            <div className="w-full lg:w-5/12">
              <div className="inline-flex items-center gap-2 bg-[#881A20] text-[#FAF6EE] px-3.5 py-1.5 rounded-full text-xs font-mono font-bold border border-[#1C1715] mb-4 shadow-retro-sm">
                <span>INTERACTIVE ESCROW CALCULATOR</span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-serif font-black text-[#1C1715] mb-4 leading-tight">
                Simulate a Campaign with Escrow &amp; Verification.
              </h2>
              <p className="text-[#453E3B] mb-8 text-sm leading-relaxed font-sans">
                Test how funds are segregated, locked in escrow, verified by BullMQ background workers over contracted days, and automatically settled with statutory 10% TDS deduction.
              </p>

              <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-lg p-6 shadow-retro space-y-6">
                <div>
                  <div className="flex justify-between text-sm font-bold mb-2">
                    <span>Total Campaign Budget:</span>
                    <span className="font-mono text-[#881A20] text-base font-bold">
                      ₹{campaignBudget.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="20000"
                    max="300000"
                    step="10000"
                    value={campaignBudget}
                    onChange={(e) => setCampaignBudget(Number(e.target.value))}
                    className="w-full accent-[#881A20] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-[#766E6A] mt-1">
                    <span>₹20,000</span>
                    <span>₹1,50,000</span>
                    <span>₹3,00,000</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm font-bold mb-2">
                    <span>Creator Slots:</span>
                    <span className="font-mono text-[#EAA023] text-base font-bold">
                      {creatorSlots} Creators
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="1"
                    value={creatorSlots}
                    onChange={(e) => setCreatorSlots(Number(e.target.value))}
                    className="w-full accent-[#EAA023] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-[#766E6A] mt-1">
                    <span>1 Creator</span>
                    <span>5 Creators</span>
                    <span>10 Creators</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono font-bold uppercase mb-2 text-[#766E6A]">
                    Compensation Model:
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCompensationType("FIXED")}
                      className={`py-2 px-3 text-xs font-mono font-bold rounded-lg border-2 transition-all ${compensationType === "FIXED"
                        ? "bg-[#881A20] text-[#FAF6EE] border-[#1C1715] shadow-retro-sm"
                        : "bg-[#FAF6EE] text-[#1C1715] border-[#1C1715]/30 hover:border-[#1C1715]"
                        }`}
                    >
                      Fixed Base Fee
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompensationType("AFFILIATE_CPC")}
                      className={`py-2 px-3 text-xs font-mono font-bold rounded-lg border-2 transition-all ${compensationType === "AFFILIATE_CPC"
                        ? "bg-[#881A20] text-[#FAF6EE] border-[#1C1715] shadow-retro-sm"
                        : "bg-[#FAF6EE] text-[#1C1715] border-[#1C1715]/30 hover:border-[#1C1715]"
                        }`}
                    >
                      Base + CPC Bonus
                    </button>
                  </div>
                </div>

                {/* Simulation Action Triggers */}
                <div className="pt-4 border-t border-[#1C1715]/10 space-y-3">
                  <div className="text-xs font-mono font-bold uppercase text-[#766E6A]">
                    Run Verification Watchdog:
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isSimulating}
                      onClick={() => handleStartSimulation(false)}
                      className="retro-btn bg-[#173020] text-[#FAF6EE] py-2.5 px-3 rounded-xl border-2 border-[#1C1715] text-xs font-mono font-bold shadow-retro hover:bg-[#1E3B27] disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 text-[#EAA023]" />
                      <span>Simulate 3-Day Happy Path</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSimulating}
                      onClick={() => handleStartSimulation(true)}
                      className="retro-btn bg-[#881A20] text-[#FAF6EE] py-2.5 px-3 rounded-xl border-2 border-[#1C1715] text-xs font-mono font-bold shadow-retro hover:bg-[#A31F27] disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FAF6EE]" />
                      <span>Simulate Post Deletion</span>
                    </button>
                  </div>
                  {(isSimulating || simulationDay !== 0) && (
                    <button
                      type="button"
                      onClick={handleResetSimulation}
                      className="w-full text-center text-xs font-mono text-[#766E6A] hover:text-[#1C1715] underline flex items-center justify-center gap-1 pt-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Verification Simulation</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Live Ledger & BullMQ Job Flow Status */}
            <div className="w-full lg:w-7/12">
              <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-lg p-6 sm:p-8 shadow-retro-lg space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b-2 border-[#1C1715] gap-4">
                  <div>
                    <h3 className="font-serif font-black text-2xl text-[#1C1715]">
                      Campaign Escrow Ledger
                    </h3>
                    <p className="text-xs font-mono text-[#766E6A]">
                      Org: Skincare Co · Campaign ID: CMP-2026-0891
                    </p>
                  </div>
                  <div className="flex items-center gap-2 bg-[#E9F3FC] border border-[#2D7FF9] text-[#2D7FF9] px-3 py-1 rounded-lg text-xs font-mono font-bold">
                    <span>ESCROW_LOCKED</span>
                  </div>
                </div>

                {/* Settlement Table */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/15">
                    <p className="text-[10px] font-mono uppercase text-[#766E6A]">Locked Escrow</p>
                    <p className="font-mono text-base font-bold text-[#1C1715] mt-1">
                      ₹{lockedEscrow.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/15">
                    <p className="text-[10px] font-mono uppercase text-[#766E6A]">Per Creator Fee</p>
                    <p className="font-mono text-base font-bold text-[#881A20] mt-1">
                      ₹{payoutPerCreator.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="bg-[#FAF6EE] p-3 rounded-xl border border-[#1C1715]/15">
                    <p className="text-[10px] font-mono uppercase text-[#766E6A]">TDS 10% (194J)</p>
                    <p className="font-mono text-base font-bold text-[#766E6A] mt-1">
                      -₹{tdsDeduction.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="bg-[#FFF4DD] p-3 rounded-xl border-2 border-[#EAA023]">
                    <p className="text-[10px] font-mono uppercase text-[#1C1715] font-bold">Net Payout (Each)</p>
                    <p className="font-mono text-base font-bold text-emerald-700 mt-1">
                      ₹{netCreatorPayout.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {/* BullMQ Job Status Visualization */}
                <div className="pt-4 border-t border-[#1C1715]/15">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-mono font-bold uppercase text-[#1C1715]">
                      BullMQ Verification Timeline (3-Day Contract)
                    </span>
                    <span className="text-[11px] font-mono text-[#766E6A]">
                      Interval: 24h checks
                    </span>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div
                      className={`p-3.5 rounded-xl border-2 transition-all flex items-center justify-between ${simulationDay >= 1
                        ? "bg-emerald-50 border-emerald-600 text-emerald-950"
                        : simulationDay === 0 && isSimulating
                          ? "bg-amber-50 border-amber-500 text-amber-950 animate-pulse"
                          : "bg-[#FAF6EE] border-[#1C1715]/30 text-[#766E6A]"
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${simulationDay >= 1
                            ? "bg-emerald-600 text-white"
                            : "bg-[#1C1715]/10 text-[#766E6A]"
                            }`}
                        >
                          1
                        </div>
                        <div>
                          <p className="font-bold">Day 01 Verification Audit</p>
                          <p className="text-[11px] opacity-80">
                            YouTube Shorts API check: URL active, #ad verified, brand tag intact.
                          </p>
                        </div>
                      </div>
                      <span className="font-bold">
                        {simulationDay >= 1
                          ? "PASSED 200 OK"
                          : simulationDay === 0 && isSimulating
                            ? "RUNNING..."
                            : "QUEUED"}
                      </span>
                    </div>

                    <div
                      className={`p-3.5 rounded-xl border-2 transition-all flex items-center justify-between ${simulationDay === -1
                        ? "bg-rose-50 border-rose-600 text-rose-950"
                        : simulationDay >= 2
                          ? "bg-emerald-50 border-emerald-600 text-emerald-950"
                          : simulationDay === 1 && isSimulating
                            ? "bg-amber-50 border-amber-500 text-amber-950 animate-pulse"
                            : "bg-[#FAF6EE] border-[#1C1715]/30 text-[#766E6A]"
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${simulationDay === -1
                            ? "bg-rose-600 text-white"
                            : simulationDay >= 2
                              ? "bg-emerald-600 text-white"
                              : "bg-[#1C1715]/10 text-[#766E6A]"
                            }`}
                        >
                          2
                        </div>
                        <div>
                          <p className="font-bold">Day 02 Verification Audit</p>
                          <p className="text-[11px] opacity-80">
                            {simulationDay === -1
                              ? "CRITICAL: Video returned 404 (Deleted by Creator)!"
                              : "YouTube API check: Video public, audio compliant, tracking link active."}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold">
                        {simulationDay === -1
                          ? "BREACH CONFIRMED"
                          : simulationDay >= 2
                            ? "PASSED 200 OK"
                            : "WAITING"}
                      </span>
                    </div>

                    <div
                      className={`p-3.5 rounded-xl border-2 transition-all flex items-center justify-between ${simulationDay === 3
                        ? "bg-[#FFF4DD] border-[#EAA023] text-[#1C1715]"
                        : "bg-[#FAF6EE] border-[#1C1715]/30 text-[#766E6A]"
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${simulationDay === 3
                            ? "bg-[#EAA023] text-[#1C1715]"
                            : "bg-[#1C1715]/10 text-[#766E6A]"
                            }`}
                        >
                          3
                        </div>
                        <div>
                          <p className="font-bold">Day 03 Final Audit &amp; Settlement</p>
                          <p className="text-[11px] opacity-80">
                            Full contract duration met. Payout released from escrow to creator bank.
                          </p>
                        </div>
                      </div>
                      <span className="font-bold">
                        {simulationDay === 3 ? "PAYOUT UNLOCKED 🎉" : "LOCKED"}
                      </span>
                    </div>
                  </div>

                  {simulationDay === 3 && (
                    <div className="mt-4 p-4 rounded-xl bg-emerald-50 border-2 border-emerald-600 text-emerald-900 flex items-center gap-3">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                      <div className="text-xs">
                        <p className="font-bold font-mono">SETTLEMENT COMPLETE</p>
                        <p>
                          Invoice #CF-2026-0042 unlocked. ₹{netCreatorPayout.toLocaleString("en-IN")}{" "}
                          transferred to Creator via UPI. PDF audit receipt archived.
                        </p>
                      </div>
                    </div>
                  )}

                  {simulationDay === -1 && (
                    <div className="mt-4 p-4 rounded-xl bg-rose-50 border-2 border-rose-600 text-rose-900 flex items-center gap-3">
                      <AlertTriangle className="w-6 h-6 text-rose-600 flex-shrink-0" />
                      <div className="text-xs">
                        <p className="font-bold font-mono">ESCROW FROZEN · BREACH WORKER TRIGGERED</p>
                        <p>
                          Post removed on Day 2. Payout frozen immediately. Brand alerted via Socket.IO.
                          Creator reliability score penalized (-15 pts). Escrow refunded to brand wallet.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-30 bg-[#1C1715] text-[#FAF6EE] py-16 font-sans border-t-2 border-[#1C1715]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-8 border-b border-[#FAF6EE]/15">
            <div className="flex items-center gap-2">
              <span className="font-bebas text-3xl tracking-wide text-[#EAA023]">VERVE.</span>
              <span className="text-xs font-mono text-[#FAF6EE]/70">
                Automated Escrow &amp; Compliance Protocol
              </span>
            </div>
            <div className="flex items-center gap-3">
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="retro-btn inline-flex items-center gap-2 bg-[#FAF6EE] text-[#1C1715] hover:bg-[#EAA023] px-3.5 py-1.5 rounded-lg border-2 border-[#1C1715] text-xs font-mono font-bold shadow-retro-sm transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45a1.62 1.62 0 1 0 0 3.24 1.62 1.62 0 0 0 0-3.24z" />
                </svg>
                <span>LinkedIn</span>
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="retro-btn inline-flex items-center gap-2 bg-[#FAF6EE] text-[#1C1715] hover:bg-[#EAA023] px-3.5 py-1.5 rounded-lg border-2 border-[#1C1715] text-xs font-mono font-bold shadow-retro-sm transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <span>GitHub</span>
              </a>
            </div>
          </div>
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs font-mono text-[#FAF6EE]/50 gap-4">
            <p>© 2026 Verve Protocol. Inspired by Micaela DL Design System.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
