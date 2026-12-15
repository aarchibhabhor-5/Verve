"use client";

import React from "react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { Sparkles, ArrowLeft } from "lucide-react";
import { resolveCreatorRoute } from "../creator_pages";

export default function CreatorPortalCatchAllRouter() {
  const params = useParams();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug)
    ? rawSlug
    : typeof rawSlug === "string"
    ? [rawSlug]
    : [];

  const match = resolveCreatorRoute(slug);
  if (!match) {
    notFound();
  }

  if (match.type === "planned") {
    return (
      <div className="max-w-2xl mx-auto my-8 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-8 shadow-retro-lg text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF4DD] border border-[#EAA023] text-xs font-jetbrains font-bold text-[#B8780E]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>NEXT IN CREATOR PORTAL ROADMAP</span>
        </div>
        <h2 className="font-bricolage font-extrabold text-3xl text-[#1C1715]">{match.pageTitle}</h2>
        <p className="font-jetbrains text-xs text-[#766E6A]">Route: {match.routePath}</p>
        <p className="text-sm font-sans text-[#453E3B]">
          This Creator Portal page is queued next per Section 12.4 of the Verve PRD.
        </p>
        <div className="pt-2">
          <Link
            href="/creator/dashboard"
            className="retro-btn inline-flex items-center gap-2 bg-[#173020] text-[#FAF6EE] font-spaceGrotesk font-bold text-xs px-5 py-2.5 rounded-xl border-2 border-[#1C1715] shadow-retro-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Creator Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const Component = match.Component;
  return <Component />;
}
