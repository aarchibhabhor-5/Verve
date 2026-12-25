import React from "react";

interface CreatorSectionHeadingProps {
  title: string;
}

/** Shared Toy Clay section heading matching the Creator Studio theme. */
export default function CreatorSectionHeading({ title }: CreatorSectionHeadingProps) {
  return (
    <div className="flex items-center gap-3 px-0.5">
      <span className="w-3 h-7 rounded-full clay-btn-coral shrink-0" />
      <h3 className="font-bricolage font-extrabold text-2xl sm:text-[26px] text-[#1C1715] tracking-tight leading-none">
        {title}
      </h3>
      <span className="h-1.5 flex-1 clay-well rounded-full" />
    </div>
  );
}
