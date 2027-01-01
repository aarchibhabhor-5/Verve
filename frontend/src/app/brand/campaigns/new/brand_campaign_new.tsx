"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import StyledSelect from "@/components/ui/StyledSelect";
import { apiGet, apiPatch, apiPost, ApiError, uploadPresignedFile } from "@/lib/apiClient";
import {
  CAMPAIGN_CATEGORY_IMAGES,
  CampaignRecord,
  INITIAL_CAMPAIGNS,
  INITIAL_WALLET,
  CompensationType,
  DeliverableType,
  formatINR,
  resolveCategoryCoverImage,
  saveCustomCampaign
} from "@/lib/brandMockData";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Plus,
  Trash2,
  Eye,
  Edit3,
  Rocket,
  Save,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  UploadCloud,
  Image as ImageIcon
} from "lucide-react";

const BUILDER_STEPS = [
  { id: 1, tag: "STEP_01", label: "Basics" },
  { id: 2, tag: "STEP_02", label: "Creative Brief" },
  { id: 3, tag: "STEP_03", label: "Deliverables" },
  { id: 4, tag: "STEP_04", label: "Compensation" }
] as const;

function CampaignBuilderForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");

  const [title, setTitle] = useState("");
  const [productCategory, setProductCategory] = useState("D2C Skincare");
  const [targetAudience, setTargetAudience] = useState("Urban Gen-Z & Millennials (18–30)");
  const [nichesText, setNichesText] = useState("Skincare, Clean Beauty");
  const [briefMarkdown, setBriefMarkdown] = useState(
    `## Campaign Objective\nShowcase the product in natural daylight and demonstrate authentic usage.\n\n### Mandatory Requirements\n- Mention key product benefits within the first 5 seconds\n- Pin your unique Verve tracking link in the description`
  );
  const [previewBrief, setPreviewBrief] = useState(false);

  const [deliverables, setDeliverables] = useState<Array<{ type: DeliverableType; count: number }>>([
    { type: "SHORT", count: 1 }
  ]);
  const [mentionsText, setMentionsText] = useState("@skincareco.in");
  const [hashtagsText, setHashtagsText] = useState("#ad, #SkinCareCo");

  const [compensationType, setCompensationType] = useState<CompensationType>("AFFILIATE_CPC");
  const [payoutINR, setPayoutINR] = useState(15000);
  const [cpcINR, setCpcINR] = useState(2.5);
  const [maxBonusINR, setMaxBonusINR] = useState(5000);
  const [barterDescription, setBarterDescription] = useState("");

  const [liveDurationDays, setLiveDurationDays] = useState(3);
  const [draftTurnaroundDays, setDraftTurnaroundDays] = useState(7);
  const [applicationDeadline, setApplicationDeadline] = useState("2026-12-28");
  const [slots, setSlots] = useState(5);
  const [targetUrl, setTargetUrl] = useState("https://skincareco.in/products/launch");
  const [budgetINR, setBudgetINR] = useState(100000);
  const [imageMode, setImageMode] = useState<"PRESET" | "UPLOAD">("PRESET");
  const [coverImage, setCoverImage] = useState("/images/campaigns/skincare-cover.jpg");
  const [localCoverPreview, setLocalCoverPreview] = useState<string | null>(null);
  const [coverKey, setCoverKey] = useState<string | undefined>(undefined);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [availableWalletPaise, setAvailableWalletPaise] = useState(INITIAL_WALLET.walletBalancePaise);
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiGet<{ kpis?: { availableWalletPaise?: number } }>("/api/v1/brand/dashboard")
      .then((res) => {
        if (typeof res.kpis?.availableWalletPaise === "number") {
          setAvailableWalletPaise(res.kpis.availableWalletPaise);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!editId) return;
    let active = true;

    async function loadDraftForEdit() {
      try {
        const res = await apiGet<{
          campaign: {
            title: string;
            productCategory: string;
            targetAudience: string;
            niches: string[];
            briefMarkdown: string;
            deliverables: Array<{ type: DeliverableType; count: number }>;
            requiredTags: { mentions: string[]; hashtags: string[] };
            compensationType: CompensationType;
            payoutPerCreator: number;
            cpcRate: number;
            maxBonusPerCreator: number;
            barterDescription?: string;
            liveDurationDays: number;
            draftTurnaroundDays: number;
            applicationDeadline: string;
            slots: number;
            targetUrl: string;
            budgetTotal: number;
            coverImage?: string;
            coverKey?: string;
          };
        }>(`/api/v1/campaigns/${encodeURIComponent(editId!)}`);
        if (!active) return;
        const c = res.campaign;
        setTitle(c.title);
        setProductCategory(c.productCategory);
        setTargetAudience(c.targetAudience);
        setNichesText(c.niches.join(", "));
        setBriefMarkdown(c.briefMarkdown);
        setDeliverables(c.deliverables);
        setMentionsText(c.requiredTags.mentions.join(", "));
        setHashtagsText(c.requiredTags.hashtags.join(", "));
        setCompensationType(c.compensationType);
        setPayoutINR(Math.round(c.payoutPerCreator / 100));
        setCpcINR(c.cpcRate / 100);
        setMaxBonusINR(Math.round(c.maxBonusPerCreator / 100));
        setBarterDescription(c.barterDescription || "");
        setLiveDurationDays(c.liveDurationDays);
        setDraftTurnaroundDays(c.draftTurnaroundDays);
        setApplicationDeadline(String(c.applicationDeadline).slice(0, 10));
        setSlots(c.slots);
        setTargetUrl(c.targetUrl);
        setBudgetINR(Math.round(c.budgetTotal / 100));
        if (c.coverImage) setCoverImage(c.coverImage);
        if (c.coverKey) setCoverKey(c.coverKey);
        return;
      } catch {
        // Fallback to local sample data
      }

      const found = INITIAL_CAMPAIGNS.find((c) => c.id === editId);
      if (!active || !found) return;
      setTitle(found.title);
      setProductCategory(found.productCategory);
      setTargetAudience(found.targetAudience);
      setNichesText(found.niches.join(", "));
      setBriefMarkdown(found.briefMarkdown);
      setDeliverables(found.deliverables);
      setMentionsText(found.requiredTags.mentions.join(", "));
      setHashtagsText(found.requiredTags.hashtags.join(", "));
      setCompensationType(found.compensationType);
      setPayoutINR(Math.round(found.payoutPerCreatorPaise / 100));
      setCpcINR(found.cpcRatePaise / 100);
      setMaxBonusINR(Math.round(found.maxBonusPerCreatorPaise / 100));
      setBarterDescription(found.barterDescription || "");
      setLiveDurationDays(found.liveDurationDays);
      setDraftTurnaroundDays(found.draftTurnaroundDays);
      setApplicationDeadline(found.applicationDeadline);
      setSlots(found.slots);
      setTargetUrl(found.targetUrl);
      setBudgetINR(Math.round(found.budgetTotalPaise / 100));
      if (found.coverImage) {
        setCoverImage(found.coverImage);
      }
    }

    void loadDraftForEdit();
    return () => {
      active = false;
    };
  }, [editId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const perCreatorLockINR =
    compensationType === "AFFILIATE_CPC" ? payoutINR + maxBonusINR : payoutINR;
  const totalRequiredEscrowINR = perCreatorLockINR * slots;
  const availableWalletINR = Math.round(availableWalletPaise / 100);
  const hasSufficientPerSlot = availableWalletINR >= perCreatorLockINR;
  const hasSufficientTotal = availableWalletINR >= totalRequiredEscrowINR;

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!title.trim() || title.trim().length < 3) {
      nextErrors.title = "Campaign title must be at least 3 characters.";
    }
    if (!targetUrl.trim().startsWith("http")) nextErrors.targetUrl = "Enter a valid http(s) URL.";
    if (liveDurationDays < 1 || liveDurationDays > 30) {
      nextErrors.liveDurationDays = "Must be between 1 and 30 days.";
    }
    if (slots < 1) nextErrors.slots = "At least 1 creator slot is required.";
    if (budgetINR < totalRequiredEscrowINR) {
      nextErrors.budgetINR = `Budget must cover ${slots} × ₹${perCreatorLockINR.toLocaleString("en-IN")} = ₹${totalRequiredEscrowINR.toLocaleString("en-IN")}.`;
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (mode: "DRAFT" | "PUBLISH") => {
    if (mode === "PUBLISH" && !validate()) {
      setCurrentStep(!title.trim() || title.trim().length < 3 ? 1 : 4);
      showToast("Please fix highlighted fields before publishing.");
      return;
    }
    if (mode === "DRAFT" && (!title.trim() || title.trim().length < 3)) {
      setErrors({ title: "Enter a title (at least 3 chars) to save draft." });
      setCurrentStep(1);
      showToast("Enter a Campaign Title before saving draft.");
      return;
    }

    setSubmitting(true);
    const niches = nichesText
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean);
    const mentions = mentionsText
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    const hashtags = hashtagsText
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      productCategory: productCategory.trim() || "D2C Skincare",
      targetAudience: targetAudience.trim() || "Urban D2C buyers",
      niches: niches.length > 0 ? niches : ["Skincare"],
      briefMarkdown:
        briefMarkdown.trim().length >= 10
          ? briefMarkdown.trim()
          : `${briefMarkdown.trim()} — Official Verve creator brief.`,
      coverImage: coverImage.startsWith("data:")
        ? resolveCategoryCoverImage(productCategory)
        : coverImage || resolveCategoryCoverImage(productCategory),
      ...(coverKey ? { coverKey } : {}),
      deliverables,
      requiredTags: {
        mentions,
        hashtags: hashtags.length > 0 ? hashtags : ["#ad"]
      },
      compensationType,
      payoutPerCreator: Math.max(100, Math.round(payoutINR * 100)),
      cpcRate: compensationType === "AFFILIATE_CPC" ? Math.round(cpcINR * 100) : 0,
      maxBonusPerCreator:
        compensationType === "AFFILIATE_CPC" ? Math.round(maxBonusINR * 100) : 0,
      ...(compensationType === "BARTER_CASH" && barterDescription
        ? { barterDescription }
        : {}),
      targetUrl: targetUrl.trim(),
      liveDurationDays,
      draftTurnaroundDays,
      applicationDeadline: new Date(applicationDeadline).toISOString(),
      slots,
      budgetTotal: Math.max(Math.round(budgetINR * 100), Math.round(totalRequiredEscrowINR * 100))
    };

    try {
      let savedId = editId;
      if (editId && /^[a-f0-9]{24}$/i.test(editId)) {
        await apiPatch(`/api/v1/campaigns/${encodeURIComponent(editId)}`, payload);
      } else {
        const created = await apiPost<{ campaign: { _id: string } }>(
          "/api/v1/campaigns",
          payload
        );
        savedId = created.campaign._id;
      }

      if (mode === "PUBLISH" && savedId) {
        await apiPost(`/api/v1/campaigns/${encodeURIComponent(savedId)}/publish`);
      }

      showToast(
        mode === "PUBLISH"
          ? "Campaign published to Marketplace (DRAFT → OPEN)!"
          : "Draft saved to Campaign Portfolio."
      );
      setTimeout(() => router.push("/brand/campaigns"), 700);
      return;
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401) {
        showToast(err.message);
        setSubmitting(false);
        return;
      }
    }

    const newId = editId || `cmp-2026-${String(Date.now()).slice(-3)}`;
    const record: CampaignRecord = {
      id: newId,
      code: newId.toUpperCase(),
      title: title.trim(),
      productCategory: productCategory.trim() || "D2C Product",
      targetAudience: targetAudience.trim(),
      niches,
      briefMarkdown,
      deliverables,
      requiredTags: { mentions, hashtags },
      compensationType,
      payoutPerCreatorPaise: payoutINR * 100,
      cpcRatePaise: compensationType === "AFFILIATE_CPC" ? Math.round(cpcINR * 100) : 0,
      maxBonusPerCreatorPaise: compensationType === "AFFILIATE_CPC" ? maxBonusINR * 100 : 0,
      barterDescription: compensationType === "BARTER_CASH" ? barterDescription : undefined,
      targetUrl,
      liveDurationDays,
      draftTurnaroundDays,
      applicationDeadline,
      slots,
      slotsFilled: 0,
      applicantCount: 0,
      budgetTotalPaise: budgetINR * 100,
      budgetCommittedPaise: 0,
      status: mode === "PUBLISH" ? "OPEN" : "DRAFT",
      coverImage: coverImage || resolveCategoryCoverImage(productCategory),
      createdAt: new Date().toISOString()
    };
    saveCustomCampaign(record);

    showToast(
      mode === "PUBLISH"
        ? "Campaign published to Marketplace (DRAFT → OPEN)!"
        : "Draft saved to Campaign Portfolio."
    );
    setTimeout(() => {
      router.push("/brand/campaigns");
    }, 900);
  };

  const handleProductFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAllowedMime = file.type === "image/jpeg" || file.type === "image/png";
    const isAllowedExt = /\.(jpe?g|png)$/i.test(file.name);
    if (!isAllowedExt || (file.type && !isAllowedMime)) {
      e.target.value = "";
      showToast("Only .jpeg, .png, and .jpg image files are supported.");
      return;
    }

    setUploadedFileName(file.name);
    setImageMode("UPLOAD");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLocalCoverPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);

    try {
      const presigned = await apiPost<{
        uploadUrl: string;
        key: string;
        publicUrl: string;
      }>("/api/v1/campaigns/cover-upload-url", {
        filename: file.name,
        contentType: file.type === "image/png" ? "image/png" : "image/jpeg",
        sizeBytes: file.size
      });
      const uploadResult = await uploadPresignedFile({
        uploadUrl: presigned.uploadUrl,
        file
      });
      setCoverKey(presigned.key);
      if (uploadResult.uploadedDirectly) {
        setCoverImage(presigned.publicUrl);
      }
      showToast("Product cover photo staged via R2 presigner.");
    } catch {
      // Unauthenticated fallback still previews locally
    }
  };

  const addDeliverable = () => {
    setDeliverables((prev) => [...prev, { type: "REEL", count: 1 }]);
  };

  const removeDeliverable = (idx: number) => {
    if (deliverables.length <= 1) return;
    setDeliverables((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto -mt-2 sm:-mt-5">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Grid: Top Title + Step-by-Step Form (8 cols) + Live Escrow Summary (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Top Navigation & Title */}
          <div>
            <Link
              href="/brand/campaigns"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#5E1015] hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Campaigns</span>
            </Link>
            <h2 className="font-instrument text-4xl sm:text-5xl text-[#1C1715] tracking-tight leading-none">
              {editId ? "Edit Draft Campaign" : "Create New Campaign"}
            </h2>
          </div>

          {/* 4-Step Progress Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-2 shadow-retro-sm">
            {BUILDER_STEPS.map((step) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setCurrentStep(step.id)}
                  className={`px-3 py-2 rounded-xl border text-left transition-all ${
                    isActive
                      ? "bg-[#5E1015] text-[#FAF6EE] border-[#1C1715] shadow-retro-sm"
                      : isCompleted
                      ? "bg-[#E8F1EC] text-[#173020] border-[#173020]/40 hover:border-[#1C1715]"
                      : "bg-[#FAF6EE] text-[#766E6A] border-[#1C1715]/20 hover:border-[#1C1715]/50 hover:text-[#1C1715]"
                  }`}
                >
                  <span className="block font-mono text-[10px] font-bold opacity-80">
                    {isCompleted ? `✓ ${step.tag}` : step.tag}
                  </span>
                  <span className="block font-sans text-xs font-semibold truncate mt-0.5">
                    {step.id}. {step.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Section 1: Basics */}
          {currentStep === 1 && (
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <h3 className="font-instrument text-2xl text-[#1C1715]">1. Campaign Basics</h3>
              <span className="text-[10px] font-mono font-bold bg-[#FAF6EE] border border-[#1C1715]/25 px-2 py-0.5 rounded">
                [STEP_01]
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Campaign Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Monsoon Vitamin C Barrier Drop"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                />
                {errors.title && (
                  <p className="text-xs font-mono text-rose-700 mt-1">{errors.title}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                    Product Category
                  </label>
                  <input
                    type="text"
                    value={productCategory}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductCategory(val);
                      if (imageMode === "PRESET") {
                        setCoverImage(resolveCategoryCoverImage(val));
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                    Target Niches (comma separated)
                  </label>
                  <input
                    type="text"
                    value={nichesText}
                    onChange={(e) => setNichesText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715] focus:outline-none focus:border-[#5E1015]"
                />
              </div>

              {/* Product Image or Category Preset Picker */}
              <div className="pt-2 space-y-3 border-t border-[#1C1715]/15">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-mono font-bold text-[#1C1715]">
                      Campaign Cover Image (Product Photo or Category Preset)
                    </span>
                    <span className="text-[11px] font-sans text-[#766E6A]">
                      Shown to creators on Marketplace &amp; Portfolio cards.
                    </span>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#FAF6EE] border border-[#1C1715]/30 rounded-lg font-mono text-[11px] shrink-0">
                    <button
                      type="button"
                      onClick={() => setImageMode("PRESET")}
                      className={`px-2.5 py-1 rounded font-bold flex items-center gap-1 ${
                        imageMode === "PRESET" ? "bg-[#5E1015] text-[#FAF6EE]" : "text-[#766E6A]"
                      }`}
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Category Presets</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode("UPLOAD")}
                      className={`px-2.5 py-1 rounded font-bold flex items-center gap-1 ${
                        imageMode === "UPLOAD" ? "bg-[#173020] text-[#FAF6EE]" : "text-[#766E6A]"
                      }`}
                    >
                      <UploadCloud className="w-3 h-3" />
                      <span>Upload Image</span>
                    </button>
                  </div>
                </div>

                {imageMode === "PRESET" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {CAMPAIGN_CATEGORY_IMAGES.map((preset) => {
                      const active = coverImage === preset.src;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCoverImage(preset.src);
                            setLocalCoverPreview(null);
                            setCoverKey(undefined);
                            setProductCategory(preset.categoryLabel);
                          }}
                          className={`group text-left rounded-xl border-2 overflow-hidden transition-all bg-[#FAF6EE] ${
                            active
                              ? "border-[#5E1015] ring-2 ring-[#EAA023] shadow-retro-sm"
                              : "border-[#1C1715]/25 hover:border-[#1C1715]"
                          }`}
                        >
                          <div className="h-20 w-full overflow-hidden bg-[#FFFDF9]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={preset.src}
                              alt={preset.categoryLabel}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <div className="p-2">
                            <p className="font-mono text-[10px] font-bold text-[#1C1715] truncate">
                              {preset.niche}
                            </p>
                            <p className="text-[9px] font-sans text-[#766E6A] truncate">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-[#FAF6EE] border-2 border-dashed border-[#173020]/50 rounded-xl p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs font-sans text-[#453E3B]">
                        <p className="font-bold text-[#1C1715]">
                          {uploadedFileName
                            ? `Selected file: ${uploadedFileName}`
                            : "Upload a product photo (.jpeg, .png, .jpg)"}
                        </p>
                        <p className="text-[11px] font-mono text-[#766E6A]">
                          Only JPEG, PNG, and JPG image files are accepted
                        </p>
                      </div>
                      <label className="cursor-pointer retro-btn bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs px-4 py-2 rounded-xl border-2 border-[#1C1715] shadow-retro-sm hover:bg-[#0F2217] inline-flex items-center gap-1.5 shrink-0">
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Choose Image File</span>
                        <input
                          type="file"
                          accept=".jpeg,.jpg,.png,image/jpeg,image/png"
                          className="hidden"
                          onChange={handleProductFileChange}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Selected Preview Strip */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#1C1715]/20">
                  <div className="w-24 h-16 rounded-lg overflow-hidden border border-[#1C1715] shrink-0 bg-[#FFFDF9]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageMode === "UPLOAD" && localCoverPreview ? localCoverPreview : coverImage}
                      alt="Selected campaign cover preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-xs">
                    <span className="font-mono text-[10px] font-bold text-[#173020] uppercase">
                      Active Card Cover Preview
                    </span>
                    <p className="font-sans text-[11px] text-[#453E3B]">
                      {imageMode === "UPLOAD"
                        ? uploadedFileName || "Uploaded product visual (.jpeg, .png, .jpg)"
                        : `Verve Studio Preset (${productCategory})`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Section 2: Markdown Brief */}
          {currentStep === 2 && (
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <h3 className="font-instrument text-2xl text-[#1C1715]">2. Creative Brief (Markdown)</h3>
              <div className="flex items-center gap-1 p-0.5 bg-[#FAF6EE] border border-[#1C1715]/25 rounded-lg text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setPreviewBrief(false)}
                  className={`px-2.5 py-1 rounded font-bold flex items-center gap-1 ${
                    !previewBrief ? "bg-[#5E1015] text-[#FAF6EE]" : "text-[#766E6A]"
                  }`}
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Write</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBrief(true)}
                  className={`px-2.5 py-1 rounded font-bold flex items-center gap-1 ${
                    previewBrief ? "bg-[#5E1015] text-[#FAF6EE]" : "text-[#766E6A]"
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview</span>
                </button>
              </div>
            </div>

            {!previewBrief ? (
              <textarea
                rows={7}
                value={briefMarkdown}
                onChange={(e) => setBriefMarkdown(e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715] leading-relaxed focus:outline-none focus:border-[#5E1015]"
              />
            ) : (
              <div className="p-4 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] space-y-2 text-sm font-sans text-[#1C1715] min-h-[168px]">
                {briefMarkdown.split("\n").map((line, i) => {
                  if (line.startsWith("## ")) {
                    return (
                      <h4 key={i} className="font-instrument text-2xl text-[#5E1015] pt-1">
                        {line.replace("## ", "")}
                      </h4>
                    );
                  }
                  if (line.startsWith("### ")) {
                    return (
                      <h5 key={i} className="font-mono font-bold text-xs uppercase text-[#173020] pt-2">
                        {line.replace("### ", "")}
                      </h5>
                    );
                  }
                  if (line.startsWith("- ")) {
                    return (
                      <p key={i} className="text-xs text-[#453E3B] pl-3">
                        • {line.replace("- ", "")}
                      </p>
                    );
                  }
                  return (
                    <p key={i} className="text-xs text-[#453E3B]">
                      {line}
                    </p>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Section 3: Deliverables & Compliance Tags */}
          {currentStep === 3 && (
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <h3 className="font-instrument text-2xl text-[#1C1715]">
                3. Deliverables &amp; Automated Caption Checks
              </h3>
              <button
                type="button"
                onClick={addDeliverable}
                className="px-3 py-1 rounded-lg border border-[#1C1715] bg-[#FAF6EE] font-mono text-[11px] font-bold hover:bg-[#E8F1EC] flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Add Deliverable</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {deliverables.map((deliv, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <StyledSelect
                    ariaLabel="Deliverable format"
                    variant="retro"
                    className="flex-1"
                    value={deliv.type}
                    onChange={(val) => {
                      const next = [...deliverables];
                      next[idx] = { ...next[idx], type: val as DeliverableType };
                      setDeliverables(next);
                    }}
                    options={[
                      { value: "SHORT", label: "YouTube Short" },
                      { value: "REEL", label: "Instagram Reel" },
                      { value: "STORY", label: "Story Frame" },
                      { value: "POST", label: "Static / Carousel Post" }
                    ]}
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={deliv.count}
                    onChange={(e) => {
                      const next = [...deliverables];
                      next[idx] = { ...next[idx], count: Math.max(1, Number(e.target.value)) };
                      setDeliverables(next);
                    }}
                    className="w-24 px-3 py-2 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={() => removeDeliverable(idx)}
                    disabled={deliverables.length <= 1}
                    className="p-2 rounded-xl border border-[#1C1715]/30 text-rose-700 hover:bg-rose-50 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Required @Mentions (checked by worker)
                </label>
                <input
                  type="text"
                  value={mentionsText}
                  onChange={(e) => setMentionsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715]"
                />
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Required #Hashtags (case-insensitive)
                </label>
                <input
                  type="text"
                  value={hashtagsText}
                  onChange={(e) => setHashtagsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715]"
                />
              </div>
            </div>
          </div>
          )}

          {/* Section 4: Compensation & Schedule */}
          {currentStep === 4 && (
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-5">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <h3 className="font-instrument text-2xl text-[#1C1715]">
                4. Compensation, Schedule &amp; Attribution
              </h3>
              <span className="text-[10px] font-mono font-bold bg-[#E8F1EC] text-[#173020] px-2 py-0.5 rounded">
                [ESCROW_RULES]
              </span>
            </div>

            {/* Compensation Type Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { id: "FIXED", title: "Fixed Fee", sub: "Flat escrow payout" },
                  { id: "AFFILIATE_CPC", title: "Base + CPC Bonus", sub: "Verified unique clicks" },
                  { id: "BARTER_CASH", title: "Barter + Cash", sub: "Product hamper + fee" }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCompensationType(opt.id)}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all ${
                    compensationType === opt.id
                      ? "border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] shadow-retro-sm"
                      : "border-[#1C1715]/30 bg-[#FAF6EE] text-[#1C1715] hover:border-[#1C1715]"
                  }`}
                >
                  <p className="font-mono text-xs font-bold">{opt.title}</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      compensationType === opt.id ? "text-[#FAF6EE]/80" : "text-[#766E6A]"
                    }`}
                  >
                    {opt.sub}
                  </p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Base Payout / Creator (₹)
                </label>
                <input
                  type="number"
                  min={500}
                  value={payoutINR}
                  onChange={(e) => setPayoutINR(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold text-[#1C1715]"
                />
              </div>

              {compensationType === "AFFILIATE_CPC" && (
                <>
                  <div>
                    <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                      CPC Rate (₹ / unique click)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={cpcINR}
                      onChange={(e) => setCpcINR(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold text-[#1C1715]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                      Max Click Bonus Cap (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxBonusINR}
                      onChange={(e) => setMaxBonusINR(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold text-[#1C1715]"
                    />
                  </div>
                </>
              )}
            </div>

            {compensationType === "BARTER_CASH" && (
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Barter Product Description
                </label>
                <input
                  type="text"
                  value={barterDescription}
                  onChange={(e) => setBarterDescription(e.target.value)}
                  placeholder="e.g., Full 4-step Skincare Hamper (worth ₹4,500)"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-sm font-sans text-[#1C1715]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-[#1C1715]/10">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Live Duration (1–30d)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={liveDurationDays}
                  onChange={(e) => setLiveDurationDays(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold"
                />
                {errors.liveDurationDays && (
                  <p className="text-[11px] font-mono text-rose-700 mt-1">{errors.liveDurationDays}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Draft Turnaround (d)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={draftTurnaroundDays}
                  onChange={(e) => setDraftTurnaroundDays(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Creator Slots
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={slots}
                  onChange={(e) => setSlots(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold"
                />
                {errors.slots && (
                  <p className="text-[11px] font-mono text-rose-700 mt-1">{errors.slots}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Apply Deadline
                </label>
                <input
                  type="date"
                  value={applicationDeadline}
                  onChange={(e) => setApplicationDeadline(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Target Redirect URL *
                </label>
                <input
                  type="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] text-xs font-mono text-[#1C1715]"
                />
                {errors.targetUrl && (
                  <p className="text-[11px] font-mono text-rose-700 mt-1">{errors.targetUrl}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Total Campaign Budget Cap (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={budgetINR}
                  onChange={(e) => setBudgetINR(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-sm font-bold text-[#1C1715]"
                />
                {errors.budgetINR && (
                  <p className="text-[11px] font-mono text-rose-700 mt-1">{errors.budgetINR}</p>
                )}
              </div>
            </div>
          </div>
          )}

          {/* Step Navigation Controls (Previous / Next) */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1))}
              disabled={currentStep === 1}
              className="retro-btn px-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] text-[#1C1715] font-mono font-bold text-xs hover:bg-[#E8F1EC] disabled:bg-[#FAF6EE] disabled:text-[#766E6A]/60 disabled:border-[#1C1715]/25 disabled:shadow-none disabled:pointer-events-none transition-all inline-flex items-center gap-2 shadow-retro-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 4))}
              disabled={currentStep === 4}
              className="retro-btn px-5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#0F2217] disabled:bg-[#FAF6EE] disabled:text-[#766E6A]/60 disabled:border-[#1C1715]/25 disabled:shadow-none disabled:pointer-events-none transition-all inline-flex items-center gap-2 shadow-retro-sm"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Publish / Draft Actions Below Campaign Form */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#1C1715]/15">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit("DRAFT")}
              className="retro-btn px-4 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FFFDF9] text-[#1C1715] font-mono font-bold text-xs hover:bg-[#E8F1EC] transition-all inline-flex items-center gap-2 shadow-retro-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? "Saving..." : "Draft Campaign"}</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit("PUBLISH")}
              className="retro-btn px-5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#490C10] transition-all inline-flex items-center gap-2 shadow-retro disabled:opacity-50"
            >
              <Rocket className="w-4 h-4" />
              <span>{submitting ? "Publishing..." : "Publish Campaign"}</span>
            </button>
          </div>
        </div>

        {/* Sticky Right Column: Escrow Summary & Wallet Check */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5">
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#173020]" />
                <h3 className="font-instrument text-2xl text-[#1C1715]">Escrow Summary</h3>
              </div>
              <span className="text-[10px] font-mono font-bold bg-[#E8F1EC] text-[#173020] px-2 py-0.5 rounded">
                [WALLET_CHECK]
              </span>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Lock per Accepted Creator:</span>
                <span className="font-bold text-[#1C1715]">
                  ₹{perCreatorLockINR.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Contracted Slots:</span>
                <span className="font-bold text-[#1C1715]">{slots} creators</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Verification Window:</span>
                <span className="font-bold text-[#1C1715]">{liveDurationDays} days</span>
              </div>
              <div className="pt-3 border-t border-[#1C1715]/15 flex justify-between items-baseline">
                <span className="text-[#453E3B] font-bold">Full Slot Commitment:</span>
                <span className="font-newsreader font-semibold text-3xl text-[#142B1D]">
                  ₹{totalRequiredEscrowINR.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Wallet Comparison Box */}
            <div
              className={`p-4 rounded-xl border-2 space-y-2 ${
                hasSufficientTotal
                  ? "bg-[#E8F1EC] border-[#173020]"
                  : "bg-[#FFF4DD] border-[#EAA023]"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono font-bold">
                <span className="flex items-center gap-1.5 text-[#1C1715]">
                  <Wallet className="w-4 h-4" />
                  Available Wallet:
                </span>
                <span className="text-[#142B1D]">{formatINR(availableWalletPaise)}</span>
              </div>

              {hasSufficientTotal ? (
                <p className="text-[11px] font-sans text-[#173020] flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>Wallet covers all {slots} creator locks immediately upon acceptance.</span>
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] font-sans text-[#453E3B] flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B8780E] shrink-0 mt-0.5" />
                    <span>
                      {hasSufficientPerSlot
                        ? `Covers up to ${Math.floor(availableWalletINR / perCreatorLockINR)} slots now; deposit ₹${(
                            totalRequiredEscrowINR - availableWalletINR
                          ).toLocaleString("en-IN")} before accepting remaining creators.`
                        : "Deposit funds into Escrow Wallet before accepting applicants."}
                    </span>
                  </p>
                  <Link
                    href="/brand/wallet"
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#5E1015] hover:underline"
                  >
                    <span>Top up Escrow Wallet →</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewCampaignPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-8 bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl font-mono text-xs">
          Loading Campaign Builder...
        </div>
      }
    >
      <CampaignBuilderForm />
    </Suspense>
  );
}
