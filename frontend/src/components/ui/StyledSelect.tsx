"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface StyledSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  variant?: "retro" | "clay";
  align?: "left" | "right";
  className?: string;
  buttonClassName?: string;
  disabled?: boolean;
}

/**
 * Custom accessible dropdown matching Verve's Brand Editorial Brutalist (`retro`)
 * and Creator Toy Claymorphism (`clay`) styles — eliminates OS-blue native select popups.
 */
export default function StyledSelect({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  variant = "retro",
  align = "left",
  className = "",
  buttonClassName = "",
  disabled = false
}: StyledSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    setOpen(false);
    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  const isClay = variant === "clay";

  const triggerBase = isClay
    ? `clay-input w-full px-3.5 py-2.5 text-xs font-jetbrains font-bold text-[#1C1715] flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
        open ? "ring-2 ring-[#EAA023]" : ""
      }`
    : `w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold text-[#1C1715] flex items-center justify-between gap-2.5 cursor-pointer transition-all hover:border-[#EAA023] hover:shadow-retro-sm focus:outline-none ${
        open ? "border-[#5E1015] shadow-retro-sm bg-[#FFFDF9]" : ""
      }`;

  const menuBase = isClay
    ? `absolute ${align === "right" ? "right-0" : "left-0"} mt-2 min-w-full w-max max-w-[min(90vw,380px)] clay-card rounded-[20px] p-1.5 z-50 space-y-1 bg-[#FFFDF9] max-h-64 overflow-y-auto`
    : `absolute ${align === "right" ? "right-0" : "left-0"} mt-2 min-w-full w-max max-w-[min(90vw,380px)] bg-[#FFFDF9] border-2 border-[#1C1715] rounded-xl shadow-retro p-1.5 z-50 space-y-1 max-h-64 overflow-y-auto`;

  return (
    <div ref={rootRef} className={`relative ${open ? "z-50" : ""} ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`${triggerBase} ${disabled ? "opacity-50 pointer-events-none" : ""} ${buttonClassName}`}
      >
        <span className="truncate text-left">{selected?.label ?? value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            isClay ? "text-[#881A20]" : "text-[#5E1015]"
          } ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={menuBase}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            const optionClasses = isClay
              ? isSelected
                ? "clay-btn-sunny text-[#1C1715] font-bold"
                : "text-[#1C1715] hover:bg-[#FAF6EE] hover:text-[#881A20] font-semibold"
              : isSelected
              ? "bg-[#5E1015] text-[#FAF6EE] border-[#1C1715] shadow-[2px_2px_0px_#1C1715] font-bold"
              : "text-[#1C1715] border-transparent hover:bg-[#FAF6EE] hover:text-[#5E1015] hover:border-[#1C1715]/20 font-bold";

            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
              >
                <button
                  type="button"
                  onClick={() => handleSelect(opt.value)}
                  className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 transition-all whitespace-nowrap cursor-pointer ${
                    isClay
                      ? "rounded-[14px] font-jetbrains text-xs"
                      : "rounded-lg border font-mono text-xs"
                  } ${optionClasses}`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isClay ? "text-[#881A20]" : "text-[#EAA023]"
                      }`}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
