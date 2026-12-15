import React from "react";

interface CreatorSectionHeadingProps {
  title: string;
}

/** Shared editorial section header matching the Creator Dashboard theme. */
export default function CreatorSectionHeading({ title }: CreatorSectionHeadingProps) {
  return (
    <div className="flex items-center gap-3 px-0.5">
      <span className="w-1.5 h-6 rounded-full bg-[#881A20] shrink-0" />
      <h3 className="font-bricolage font-extrabold text-2xl sm:text-[26px] text-[#1C1715] tracking-tight leading-none">
        {title}
      </h3>
      <span className="h-[2px] flex-1 bg-[#1C1715]/15 rounded-full" />
    </div>
  );
}
