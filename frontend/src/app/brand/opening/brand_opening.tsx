"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BrandOpeningOverlay from "@/components/DomeGallery/BrandOpeningOverlay";
import {
  consumeBrandLoginIntro,
  resetInMemoryBrandIntroGuard
} from "@/lib/brandSession";

export default function BrandOpeningPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (consumeBrandLoginIntro()) {
      setAuthorized(true);
    } else {
      router.replace("/brand/dashboard");
    }
  }, [router]);

  if (!authorized) {
    return <div className="min-h-screen bg-[#FFFDF9]" />;
  }

  return (
    <BrandOpeningOverlay
      onComplete={() => {
        resetInMemoryBrandIntroGuard();
        router.replace("/brand/dashboard");
      }}
    />
  );
}
