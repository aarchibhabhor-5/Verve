"use client";

import React from "react";
import { notFound, useParams } from "next/navigation";
import { resolveBrandRoute } from "../brand_pages";

export default function BrandPortalCatchAllRouter() {
  const params = useParams();
  const rawSlug = params?.slug;
  const slug = Array.isArray(rawSlug)
    ? rawSlug
    : typeof rawSlug === "string"
    ? [rawSlug]
    : [];

  const match = resolveBrandRoute(slug);
  if (!match) {
    notFound();
  }

  const Component = match.Component as React.ComponentType<Record<string, unknown>>;
  return <Component {...(match.props ?? {})} />;
}
