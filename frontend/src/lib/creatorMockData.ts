import {
  CampaignRecord,
  CollaborationStatus,
  CompensationType,
  DeliverableType,
  formatINR,
  getCustomCampaigns,
  resolveCategoryCoverImage
} from "./brandMockData";

export { formatINR };
export type { CompensationType, DeliverableType };

export interface RevisionPin {
  id: string;
  timecode: string;
  author: string;
  note: string;
  resolved: boolean;
}

export interface CreatorDealRecord {
  id: string;
  collabId: string;
  campaignId: string;
  brandName: string;
  campaignTitle: string;
  deliverableSummary: string;
  status: CollaborationStatus;
  compensationType: "FIXED" | "AFFILIATE_CPC";
  basePayoutPaise: number;
  cpcRatePaise: number;
  earnedBonusPaise: number;
  maxBonusPaise: number;
  uniqueClicks: number;
  requiredLiveDays: number;
  verifiedDaysCount: number;
  nextAuditIn: string;
  draftVersionCount: number;
  revisionDeadlineHours?: number;
  revisionPins: RevisionPin[];
  trackingShortUrl?: string;
  livePostUrl?: string;
  invoiceNumber?: string;
  tdsAmountPaise: number;
  netPayoutPaise: number;
}

export interface CreatorPayoutRecord {
  id: string;
  invoiceNumber: string;
  campaignTitle: string;
  brandName: string;
  grossPaise: number;
  tdsPaise: number;
  netPaise: number;
  state: "UNLOCKED" | "PAID" | "UPCOMING_LOCKED";
  etaLabel: string;
  payoutChannel: string;
}

export interface CreatorNotificationItem {
  id: string;
  type: "revision" | "verify" | "payout" | "accepted";
  title: string;
  detail: string;
  time: string;
  read: boolean;
  actionLabel: string;
  href: string;
}

export const INITIAL_CREATOR_DEALS: CreatorDealRecord[] = [
  {
    id: "deal-2",
    collabId: "collab-2",
    campaignId: "cmp-2026-002",
    brandName: "Tranca Streetwear",
    campaignTitle: "Tranca Heavyweight Hoodie",
    deliverableSummary: "1x YouTube Short (@00:45) · Mention @trancastreet · #StreetwearDrop",
    status: "CHANGES_REQUESTED",
    compensationType: "FIXED",
    basePayoutPaise: 2000000, // ₹20,000
    cpcRatePaise: 0,
    earnedBonusPaise: 0,
    maxBonusPaise: 0,
    uniqueClicks: 0,
    requiredLiveDays: 5,
    verifiedDaysCount: 0,
    nextAuditIn: "Awaiting Draft v3 upload",
    draftVersionCount: 2,
    revisionDeadlineHours: 18,
    revisionPins: [
      {
        id: "rp-1",
        timecode: "00:14.02",
        author: "Arun Mehta (Brand Admin)",
        note: "Make the embroidered Tranca chest logo clearly visible in frame.",
        resolved: false
      },
      {
        id: "rp-2",
        timecode: "00:26.15",
        author: "Neha Kapoor (Reviewer)",
        note: "Keep the mandatory #ad disclosure banner readable for at least 3 seconds.",
        resolved: false
      }
    ],
    invoiceNumber: "CF-2026-0005",
    tdsAmountPaise: 200000,
    netPayoutPaise: 1800000
  },
  {
    id: "deal-1",
    collabId: "collab-1",
    campaignId: "cmp-2026-001",
    brandName: "SkinCare Co.",
    campaignTitle: "Glow Hydration Serum",
    deliverableSummary: "1x YouTube Short + 1x Story · Attribution tracking link in pinned comment",
    status: "LIVE_MONITORING",
    compensationType: "AFFILIATE_CPC",
    basePayoutPaise: 1500000, // ₹15,000
    cpcRatePaise: 300, // ₹3 / click
    earnedBonusPaise: 460500, // ₹4,605
    maxBonusPaise: 600000,
    uniqueClicks: 1535,
    requiredLiveDays: 3,
    verifiedDaysCount: 2,
    nextAuditIn: "04h 12m (Final Day 3 check)",
    draftVersionCount: 2,
    revisionPins: [],
    trackingShortUrl: "https://vrv.io/go/pooja-glow26",
    livePostUrl: "https://youtube.com/shorts/verve-demo-1",
    invoiceNumber: "CF-2026-0002",
    tdsAmountPaise: 196100,
    netPayoutPaise: 1764400
  },
  {
    id: "deal-4",
    collabId: "collab-4",
    campaignId: "cmp-2026-001",
    brandName: "SkinCare Co.",
    campaignTitle: "Glow Dewy Mist Launch",
    deliverableSummary: "1x YouTube Short · Link in description + #GlowMist",
    status: "APPROVED_TO_POST",
    compensationType: "AFFILIATE_CPC",
    basePayoutPaise: 1500000, // ₹15,000
    cpcRatePaise: 250,
    earnedBonusPaise: 0,
    maxBonusPaise: 500000,
    uniqueClicks: 0,
    requiredLiveDays: 3,
    verifiedDaysCount: 0,
    nextAuditIn: "Generate tracking URL & submit live post",
    draftVersionCount: 1,
    revisionPins: [],
    trackingShortUrl: "https://vrv.io/go/aarchi-mist26",
    invoiceNumber: "CF-2026-0006",
    tdsAmountPaise: 150000,
    netPayoutPaise: 1350000
  },
  {
    id: "deal-3",
    collabId: "collab-5",
    campaignId: "cmp-2026-004",
    brandName: "HyperVolt Nutrition",
    campaignTitle: "HyperVolt Energy Crunch",
    deliverableSummary: "1x Instagram Reel · 3-Day Verification Completed 100%",
    status: "COMPLETED",
    compensationType: "FIXED",
    basePayoutPaise: 6000000, // ₹60,000
    cpcRatePaise: 0,
    earnedBonusPaise: 0,
    maxBonusPaise: 0,
    uniqueClicks: 3357,
    requiredLiveDays: 3,
    verifiedDaysCount: 3,
    nextAuditIn: "Contract fulfilled · 3/3 passed",
    draftVersionCount: 1,
    revisionPins: [],
    trackingShortUrl: "https://vrv.io/go/aarchi-volt",
    livePostUrl: "https://instagram.com/reel/verve-volt",
    invoiceNumber: "CF-2026-0001",
    tdsAmountPaise: 600000,
    netPayoutPaise: 5400000
  }
];

export const INITIAL_CREATOR_PAYOUTS: CreatorPayoutRecord[] = [
  {
    id: "pay-1",
    invoiceNumber: "CF-2026-0001",
    campaignTitle: "HyperVolt Energy Crunch",
    brandName: "HyperVolt Nutrition",
    grossPaise: 6000000,
    tdsPaise: 600000,
    netPaise: 5400000,
    state: "UNLOCKED",
    etaLabel: "Ready for UPI settlement",
    payoutChannel: "aarchi@okhdfcbank"
  },
  {
    id: "pay-2",
    invoiceNumber: "CF-2026-0002",
    campaignTitle: "Glow Hydration Serum",
    brandName: "SkinCare Co.",
    grossPaise: 1960500,
    tdsPaise: 196100,
    netPaise: 1764400,
    state: "UPCOMING_LOCKED",
    etaLabel: "Unlocks after Day 3/3 audit (24h)",
    payoutChannel: "Escrow Locked"
  },
  {
    id: "pay-3",
    invoiceNumber: "CF-2026-0005",
    campaignTitle: "Tranca Heavyweight Hoodie",
    brandName: "Tranca Streetwear",
    grossPaise: 2000000,
    tdsPaise: 200000,
    netPaise: 1800000,
    state: "UPCOMING_LOCKED",
    etaLabel: "Reserved · Pending v3 approval + 5d live",
    payoutChannel: "Escrow Locked"
  },
  {
    id: "pay-4",
    invoiceNumber: "CF-2026-0006",
    campaignTitle: "Glow Dewy Mist Launch",
    brandName: "SkinCare Co.",
    grossPaise: 1500000,
    tdsPaise: 150000,
    netPaise: 1350000,
    state: "UPCOMING_LOCKED",
    etaLabel: "Publish live URL to begin Day 1/3 countdown",
    payoutChannel: "Escrow Locked"
  }
];

export const INITIAL_CREATOR_NOTIFICATIONS: CreatorNotificationItem[] = [
  {
    id: "cn-1",
    type: "revision",
    title: "2 Frame Pins Added · Tranca Hoodie",
    detail: "Brand requested tweaks at @00:14.02 and @00:26.15. Upload v3 within 18h.",
    time: "14m ago",
    read: false,
    actionLabel: "Open Revision Studio",
    href: "/creator/collaborations/collab-2"
  },
  {
    id: "cn-2",
    type: "verify",
    title: "Day 02 Audit Passed 200 OK",
    detail: "Glow Hydration Serum YouTube Short verified public with #ad intact. 24h left.",
    time: "1h ago",
    read: false,
    actionLabel: "View Deal",
    href: "/creator/collaborations/collab-1"
  },
  {
    id: "cn-3",
    type: "payout",
    title: "₹54,000 Payout Unlocked!",
    detail: "HyperVolt 3-day contract verified. 10% TDS (₹6,000) recorded under Sec 194J.",
    time: "3h ago",
    read: false,
    actionLabel: "View Earnings",
    href: "/creator/earnings"
  },
  {
    id: "cn-4",
    type: "accepted",
    title: "Approved to Post Live · Dewy Mist",
    detail: "Draft v1 approved! Copy your tracking link and submit the live Short URL.",
    time: "1d ago",
    read: true,
    actionLabel: "Post Live URL",
    href: "/creator/collaborations/collab-4"
  }
];

export interface MarketplaceCampaignRecord {
  id: string;
  code: string;
  brandName: string;
  title: string;
  niche: "Skincare" | "Streetwear" | "Fitness" | "Tech" | "Lifestyle";
  coverImage: string;
  compensationType: CompensationType;
  payoutPerCreatorPaise: number;
  cpcRatePaise: number;
  maxBonusPerCreatorPaise: number;
  barterSummary?: string;
  deliverables: Array<{ type: DeliverableType; count: number; durationNote: string }>;
  slotsTotal: number;
  slotsFilled: number;
  deadlineLabel: string;
  deadlineDays: number;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  escrowVerified: boolean;
  targetUrl: string;
  requiredMentions: string[];
  requiredHashtags: string[];
  briefSections: {
    overview: string;
    hookRequirements: string[];
    complianceRules: string[];
  };
  appliedInitially?: boolean;
}

export const MARKETPLACE_CAMPAIGNS: MarketplaceCampaignRecord[] = [
  {
    id: "cmp-2026-001",
    code: "SKIN-GLW-01",
    brandName: "SkinCare Co.",
    title: "Glow Hydration Serum Summer Drop",
    niche: "Skincare",
    coverImage: "/images/campaigns/skincare-cover.jpg",
    compensationType: "AFFILIATE_CPC",
    payoutPerCreatorPaise: 1500000,
    cpcRatePaise: 300,
    maxBonusPerCreatorPaise: 600000,
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "45s morning skincare routine" },
      { type: "STORY", count: 1, durationNote: "With trackable swipe/link sticker" }
    ],
    slotsTotal: 5,
    slotsFilled: 3,
    deadlineLabel: "Ends in 3 days",
    deadlineDays: 3,
    liveDurationDays: 3,
    draftTurnaroundDays: 4,
    escrowVerified: true,
    targetUrl: "https://skincareco.in/products/glow-hydration-serum",
    requiredMentions: ["@skincareco_in"],
    requiredHashtags: ["#ad", "#GlowHydration", "#VerveVerified"],
    briefSections: {
      overview:
        "Show real morning skin hydration texture in natural daylight without heavy beauty filters. Highlight hyaluronic barrier absorption within the first 5 seconds.",
      hookRequirements: [
        "Open with a close-up dropper application on bare skin.",
        "Call out 'Zero sticky finish in Indian humidity' by 00:12.",
        "Include pinned attribution link in top comment / story link."
      ],
      complianceRules: [
        "Keep YouTube Short public for 3 full days (72 hours).",
        "Display #ad visibly in both video caption and pinned comment.",
        "Avoid unverified medical claims (no 'cures acne' wording)."
      ]
    }
  },
  {
    id: "cmp-2026-007",
    code: "BREW-KOP-07",
    brandName: "Kopi Craft Roasters",
    title: "Monsoon Cold Brew Concentrate Kit",
    niche: "Lifestyle",
    coverImage: "/images/campaigns/lifestyle-cover.jpg",
    compensationType: "FIXED",
    payoutPerCreatorPaise: 2400000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    deliverables: [
      { type: "REEL", count: 1, durationNote: "30-45s aesthetic iced pour" },
      { type: "STORY", count: 2, durationNote: "Unboxing + morning brew check-in" }
    ],
    slotsTotal: 4,
    slotsFilled: 2,
    deadlineLabel: "Ends in 5 days",
    deadlineDays: 5,
    liveDurationDays: 5,
    draftTurnaroundDays: 3,
    escrowVerified: true,
    targetUrl: "https://kopicraft.in/monsoon-kit",
    requiredMentions: ["@kopicraft.in"],
    requiredHashtags: ["#ad", "#MonsoonColdBrew", "#KopiAtHome"],
    briefSections: {
      overview:
        "Create an ASMR iced cold-brew pour ritual inside a cozy desk or kitchen setup. Focus on 15-second concentrate convenience for busy creators.",
      hookRequirements: [
        "Lead with ice clinking and dark cold brew swirl shot.",
        "Mention Chikmagalur single-estate roast flavor notes.",
        "Show the tin packaging clearly facing camera for 3+ seconds."
      ],
      complianceRules: [
        "Maintain live public post status for 5 continuous days.",
        "Retain #ad disclosure and @kopicraft.in mention in caption."
      ]
    }
  },
  {
    id: "cmp-2026-008",
    code: "VOLT-PRO-08",
    brandName: "HyperVolt Nutrition",
    title: "Plant Isolate Protein Travel Sachets",
    niche: "Fitness",
    coverImage: "/images/campaigns/fitness-cover.jpg",
    compensationType: "AFFILIATE_CPC",
    payoutPerCreatorPaise: 1800000,
    cpcRatePaise: 400,
    maxBonusPerCreatorPaise: 800000,
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "Gym bag breakdown + taste test" }
    ],
    slotsTotal: 6,
    slotsFilled: 4,
    deadlineLabel: "Ends in 4 days",
    deadlineDays: 4,
    liveDurationDays: 4,
    draftTurnaroundDays: 3,
    escrowVerified: true,
    targetUrl: "https://hypervoltnutrition.in/travel-sachets",
    requiredMentions: ["@hypervoltnutrition"],
    requiredHashtags: ["#ad", "#CleanProtein", "#HyperVoltDaily"],
    briefSections: {
      overview:
        "Highlight single-serve protein sachets designed for travel and post-workout shakes with zero chalky texture.",
      hookRequirements: [
        "Start at the gym locker or airport lounge mixing a sachet in water.",
        "Call out 25g clean protein and zero added sugar.",
        "Drive viewers to tracked sachet trial link."
      ],
      complianceRules: [
        "Post must stay public without archiving for 4 days.",
        "Must disclose paid partnership per ASCI #ad guidelines."
      ]
    }
  },
  {
    id: "cmp-2026-009",
    code: "TRAN-OVS-09",
    brandName: "Tranca Streetwear",
    title: "Acid-Wash Varsity Tee Capsule",
    niche: "Streetwear",
    coverImage: "/images/campaigns/streetwear-cover.jpg",
    compensationType: "BARTER_CASH",
    payoutPerCreatorPaise: 1200000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    barterSummary: "Full 3-piece capsule hamper worth ₹7,500 + ₹12,000 escrow cash",
    deliverables: [
      { type: "REEL", count: 1, durationNote: "3-outfit street styling transition" },
      { type: "POST", count: 1, durationNote: "4-slide fit check carousel" }
    ],
    slotsTotal: 8,
    slotsFilled: 5,
    deadlineLabel: "Ends in 9 days",
    deadlineDays: 9,
    liveDurationDays: 7,
    draftTurnaroundDays: 5,
    escrowVerified: true,
    targetUrl: "https://trancastreet.in/acid-varsity",
    requiredMentions: ["@trancastreet"],
    requiredHashtags: ["#ad", "#TrancaDrop", "#StreetwearIndia"],
    briefSections: {
      overview:
        "Show 3 crisp daytime/nighttime styling transitions around our 260 GSM acid-wash varsity tee.",
      hookRequirements: [
        "Beat-synced transition showing back embroidery details.",
        "Pin fabric weight (260 GSM combed cotton) text overlay."
      ],
      complianceRules: [
        "7-day live duration window after publish.",
        "Watermark-free clean reel upload in Draft Review before publishing."
      ]
    }
  },
  {
    id: "cmp-2026-010",
    code: "KRON-ANC-10",
    brandName: "Krono Audio Labs",
    title: "Studio ANC Wireless Creator Headphones",
    niche: "Tech",
    coverImage: "/images/campaigns/tech-cover.jpg",
    compensationType: "FIXED",
    payoutPerCreatorPaise: 3200000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "Mic isolation & desk setup test" },
      { type: "STORY", count: 1, durationNote: "Real café noise test clip" }
    ],
    slotsTotal: 3,
    slotsFilled: 1,
    deadlineLabel: "Ends in 12 days",
    deadlineDays: 12,
    liveDurationDays: 5,
    draftTurnaroundDays: 4,
    escrowVerified: true,
    targetUrl: "https://kronoaudio.in/studio-anc",
    requiredMentions: ["@kronoaudio"],
    requiredHashtags: ["#ad", "#KronoStudioANC", "#DeskSetupIndia"],
    briefSections: {
      overview:
        "Demonstrate active noise cancellation during real editing or café work sessions. Showcase dual-device switching between laptop and phone.",
      hookRequirements: [
        "Record raw café ambient noise vs ANC mic isolation comparison.",
        "Highlight 55-hour battery & USB-C lossless mode."
      ],
      complianceRules: [
        "5-day public post lock after publish.",
        "Mandatory #ad disclosure in caption and on-screen badge."
      ]
    }
  },
  {
    id: "cmp-2026-011",
    code: "AUR-BOT-11",
    brandName: "Aurelia Botanics",
    title: "Vitamin C + Ceramide Barrier Gel-Cream",
    niche: "Skincare",
    coverImage: "/images/campaigns/skincare-cover.jpg",
    compensationType: "FIXED",
    payoutPerCreatorPaise: 2200000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    deliverables: [
      { type: "REEL", count: 1, durationNote: "AM barrier-repair texture routine" },
      { type: "STORY", count: 1, durationNote: "7-day glass-skin check-in" }
    ],
    slotsTotal: 6,
    slotsFilled: 2,
    deadlineLabel: "Ends in 8 days",
    deadlineDays: 8,
    liveDurationDays: 5,
    draftTurnaroundDays: 3,
    escrowVerified: true,
    targetUrl: "https://aureliabotanics.in/ceramide-gel",
    requiredMentions: ["@aureliabotanics"],
    requiredHashtags: ["#ad", "#BarrierRepair", "#AureliaGlow"],
    briefSections: {
      overview:
        "Show lightweight gel-cream absorption over damp skin in natural morning light with zero white cast under sunscreen.",
      hookRequirements: [
        "Swab texture across back of hand & cheek in natural window light.",
        "Call out 5-ceramide + stable ethyl ascorbic acid blend."
      ],
      complianceRules: [
        "Keep post public for 5 full days.",
        "Include #ad and @aureliabotanics tag in caption."
      ]
    }
  },
  {
    id: "cmp-2026-012",
    code: "VBR-MTC-12",
    brandName: "VerveBrew Matcha",
    title: "Ceremonial First-Harvest Uji Matcha Tin",
    niche: "Lifestyle",
    coverImage: "/images/campaigns/lifestyle-cover.jpg",
    compensationType: "BARTER_CASH",
    payoutPerCreatorPaise: 1400000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    barterSummary: "Bamboo chasen whisk kit worth ₹3,200 + ₹14,000 escrow cash",
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "60s bamboo whisk + oat latte pour" }
    ],
    slotsTotal: 5,
    slotsFilled: 1,
    deadlineLabel: "Ends in 10 days",
    deadlineDays: 10,
    liveDurationDays: 4,
    draftTurnaroundDays: 4,
    escrowVerified: true,
    targetUrl: "https://vervebrew.in/uji-matcha",
    requiredMentions: ["@vervebrew"],
    requiredHashtags: ["#ad", "#MatchaRitual", "#CalmEnergy"],
    briefSections: {
      overview:
        "Film an aesthetic morning whisking ritual replacing afternoon coffee jitters with calm L-theanine focus.",
      hookRequirements: [
        "Overhead macro shot of vibrant jade froth over ice & oat milk.",
        "Share honest zero-bitterness taste reaction."
      ],
      complianceRules: [
        "4-day live post lock after publish.",
        "Display #ad visibly above the fold."
      ]
    }
  },
  {
    id: "cmp-2026-013",
    code: "KIN-UTL-13",
    brandName: "Kinetix Wear",
    title: "Ripstop Modular Cargo & Tech Shell",
    niche: "Streetwear",
    coverImage: "/images/campaigns/streetwear-cover.jpg",
    compensationType: "AFFILIATE_CPC",
    payoutPerCreatorPaise: 1800000,
    cpcRatePaise: 350,
    maxBonusPerCreatorPaise: 700000,
    deliverables: [
      { type: "REEL", count: 1, durationNote: "Water-repellent pocket utility lookbook" },
      { type: "STORY", count: 1, durationNote: "Swipe link to capsule drop" }
    ],
    slotsTotal: 7,
    slotsFilled: 3,
    deadlineLabel: "Ends in 11 days",
    deadlineDays: 11,
    liveDurationDays: 5,
    draftTurnaroundDays: 4,
    escrowVerified: true,
    targetUrl: "https://kinetixwear.in/ripstop-drop",
    requiredMentions: ["@kinetixwear"],
    requiredHashtags: ["#ad", "#GorpcoreIndia", "#KinetixDrop"],
    briefSections: {
      overview:
        "Highlight water-repellent ripstop fabric and convertible ankle toggles through a city commute outfit check.",
      hookRequirements: [
        "Start with water-droplet bead test on jacket sleeve.",
        "Tag fit sizing details cleanly in caption."
      ],
      complianceRules: [
        "5-day public post lock.",
        "Mandatory #ad disclosure in caption."
      ]
    }
  },
  {
    id: "cmp-2026-014",
    code: "VLT-GAN-14",
    brandName: "VoltCharge Labs",
    title: "MagSafe 65W Pocket GaN Creator Brick",
    niche: "Tech",
    coverImage: "/images/campaigns/tech-cover.jpg",
    compensationType: "FIXED",
    payoutPerCreatorPaise: 2600000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "What's in my shoot bag power test" }
    ],
    slotsTotal: 4,
    slotsFilled: 1,
    deadlineLabel: "Ends in 7 days",
    deadlineDays: 7,
    liveDurationDays: 5,
    draftTurnaroundDays: 3,
    escrowVerified: true,
    targetUrl: "https://voltchargelabs.in/gan65",
    requiredMentions: ["@voltchargelabs"],
    requiredHashtags: ["#ad", "#CreatorCarry", "#GaN65W"],
    briefSections: {
      overview:
        "Show charging a mirrorless camera, MacBook Air, and phone simultaneously from a single pocket-sized GaN brick.",
      hookRequirements: [
        "Size comparison next to AirPods case on desk mat.",
        "Show simultaneous 3-port fast-charge readout."
      ],
      complianceRules: [
        "5-day live verification lock.",
        "Mandatory #ad disclosure."
      ]
    }
  },
  {
    id: "cmp-2026-015",
    code: "PEK-HYD-15",
    brandName: "PeakPulse Hydration",
    title: "Zero-Sugar Electrolyte Recovery Tubes",
    niche: "Fitness",
    coverImage: "/images/campaigns/fitness-cover.jpg",
    compensationType: "AFFILIATE_CPC",
    payoutPerCreatorPaise: 1600000,
    cpcRatePaise: 300,
    maxBonusPerCreatorPaise: 600000,
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "Post-run recovery hydration routine" }
    ],
    slotsTotal: 8,
    slotsFilled: 2,
    deadlineLabel: "Ends in 9 days",
    deadlineDays: 9,
    liveDurationDays: 4,
    draftTurnaroundDays: 3,
    escrowVerified: true,
    targetUrl: "https://peakpulse.in/electrolytes",
    requiredMentions: ["@peakpulse.in"],
    requiredHashtags: ["#ad", "#PeakHydration", "#RunClubIndia"],
    briefSections: {
      overview:
        "Capture a real morning run or pilates cool-down dropping a citrus fizz tablet into cold water.",
      hookRequirements: [
        "Fizz dissolve shot inside clear bottle right after workout.",
        "Call out zero added sugar and 5 essential electrolytes."
      ],
      complianceRules: [
        "4-day public post lock.",
        "Mandatory #ad tag in caption and verbal disclosure."
      ]
    }
  }
];

const APPLIED_CAMPAIGNS_KEY = "verve_creator_applied_campaigns_v1";

export function getAppliedCampaignIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(APPLIED_CAMPAIGNS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function markCampaignApplied(campaignId: string): void {
  if (typeof window === "undefined") return;
  const current = getAppliedCampaignIds();
  if (!current.includes(campaignId)) {
    localStorage.setItem(APPLIED_CAMPAIGNS_KEY, JSON.stringify([...current, campaignId]));
  }
}

function mapCategoryToNiche(category: string): MarketplaceCampaignRecord["niche"] {
  const lower = category.toLowerCase();
  if (lower.includes("coffee") || lower.includes("lifestyle") || lower.includes("beverage") || lower.includes("food")) {
    return "Lifestyle";
  }
  if (lower.includes("fit") || lower.includes("nutri")) return "Fitness";
  if (lower.includes("street") || lower.includes("apparel") || lower.includes("fashion")) return "Streetwear";
  if (lower.includes("tech") || lower.includes("audio")) return "Tech";
  return "Skincare";
}

function toMarketplaceRecord(c: CampaignRecord): MarketplaceCampaignRecord {
  const niche = mapCategoryToNiche(`${c.productCategory} ${c.niches.join(" ")}`);
  return {
    id: c.id,
    code: c.code,
    brandName: "SkinCare Co.",
    title: c.title,
    niche,
    coverImage: c.coverImage || resolveCategoryCoverImage(c.productCategory),
    compensationType: c.compensationType,
    payoutPerCreatorPaise: c.payoutPerCreatorPaise,
    cpcRatePaise: c.cpcRatePaise,
    maxBonusPerCreatorPaise: c.maxBonusPerCreatorPaise,
    barterSummary: c.barterDescription,
    deliverables: c.deliverables.map((d) => ({ ...d, durationNote: "Creator deliverable" })),
    slotsTotal: c.slots,
    slotsFilled: c.slotsFilled,
    deadlineLabel: `Deadline: ${c.applicationDeadline}`,
    deadlineDays: 6,
    liveDurationDays: c.liveDurationDays,
    draftTurnaroundDays: c.draftTurnaroundDays,
    escrowVerified: true,
    targetUrl: c.targetUrl,
    requiredMentions: c.requiredTags.mentions,
    requiredHashtags: c.requiredTags.hashtags,
    briefSections: {
      overview: c.briefMarkdown.replace(/[#*`]/g, "").slice(0, 180),
      hookRequirements: ["Follow brief talking points and pin unique Verve tracking link."],
      complianceRules: [
        `Maintain public live post for ${c.liveDurationDays} continuous days.`,
        `Include mandatory disclosures: ${c.requiredTags.hashtags.join(", ")}`
      ]
    }
  };
}

export function getAllMarketplaceCampaigns(): MarketplaceCampaignRecord[] {
  const custom = getCustomCampaigns()
    .filter((c) => c.status === "OPEN" || c.status === "ACTIVE")
    .map(toMarketplaceRecord);
  const baseFiltered = MARKETPLACE_CAMPAIGNS.filter((b) => !custom.some((c) => c.id === b.id));
  return [...custom, ...baseFiltered];
}

export interface StudioDraftComment {
  id: string;
  timestampSec: number;
  timecode: string;
  author: string;
  role: string;
  text: string;
  resolved: boolean;
}

export interface StudioDraftVersion {
  version: number;
  uploadedAt: string;
  durationSec: number;
  fps: number;
  status: "CHANGES_REQUESTED" | "APPROVED" | "PENDING_REVIEW";
  comments: StudioDraftComment[];
}

export const INITIAL_STUDIO_DRAFTS: Record<string, StudioDraftVersion[]> = {
  "collab-2": [
    {
      version: 1,
      uploadedAt: "2 days ago",
      durationSec: 45,
      fps: 30,
      status: "CHANGES_REQUESTED",
      comments: [
        {
          id: "c-v1-1",
          timestampSec: 6.4,
          timecode: "00:06.12",
          author: "Arun Mehta",
          role: "Brand Admin",
          text: "Tighten intro hook cut before hoodie reveal.",
          resolved: true
        }
      ]
    },
    {
      version: 2,
      uploadedAt: "4 hours ago",
      durationSec: 44,
      fps: 30,
      status: "CHANGES_REQUESTED",
      comments: [
        {
          id: "rp-1",
          timestampSec: 14.07,
          timecode: "00:14.02",
          author: "Arun Mehta",
          role: "Brand Admin",
          text: "Make the embroidered Tranca chest logo clearly visible in frame.",
          resolved: false
        },
        {
          id: "rp-2",
          timestampSec: 26.5,
          timecode: "00:26.15",
          author: "Neha Kapoor",
          role: "Compliance Reviewer",
          text: "Keep the mandatory #ad disclosure banner readable for at least 3 seconds.",
          resolved: false
        }
      ]
    }
  ],
  "collab-1": [
    {
      version: 2,
      uploadedAt: "3 days ago",
      durationSec: 38,
      fps: 30,
      status: "APPROVED",
      comments: [
        {
          id: "c-glow-1",
          timestampSec: 11.2,
          timecode: "00:11.06",
          author: "Riya Sen",
          role: "SkinCare Co.",
          text: "Great serum texture close-up and #ad tag placement. Approved!",
          resolved: true
        }
      ]
    }
  ],
  "collab-4": [
    {
      version: 1,
      uploadedAt: "Yesterday",
      durationSec: 34,
      fps: 30,
      status: "APPROVED",
      comments: [
        {
          id: "c-mist-1",
          timestampSec: 8.5,
          timecode: "00:08.15",
          author: "Riya Sen",
          role: "SkinCare Co.",
          text: "Hook and lighting are approved. Ready to publish live URL.",
          resolved: true
        }
      ]
    }
  ]
};

export interface ComplianceAuditLog {
  id: string;
  dayLabel: string;
  timestamp: string;
  httpStatus: string;
  checksPassed: string[];
  passed: boolean;
}

export const INITIAL_AUDIT_LOGS: Record<string, ComplianceAuditLog[]> = {
  "collab-1": [
    {
      id: "log-1",
      dayLabel: "Day 01 Watchdog",
      timestamp: "Yesterday · 10:00 IST",
      httpStatus: "200 OK · Public",
      checksPassed: ["#ad disclosure intact", "@skincareco_in mention active", "UTM link reachable"],
      passed: true
    },
    {
      id: "log-2",
      dayLabel: "Day 02 Watchdog",
      timestamp: "Today · 10:00 IST",
      httpStatus: "200 OK · Public",
      checksPassed: ["#ad disclosure intact", "Audio & caption unchanged", "1,535 unique clicks"],
      passed: true
    }
  ],
  "collab-5": [
    {
      id: "log-5-1",
      dayLabel: "Day 01–03 Watchdog",
      timestamp: "Completed 100%",
      httpStatus: "200 OK · All 3 Checks Passed",
      checksPassed: ["Zero edits", "All disclosures verified", "Escrow unlocked for payout"],
      passed: true
    }
  ]
};

export interface CreatorProfileData {
  displayName: string;
  handle: string;
  tierLabel: string;
  tagline: string;
  bio: string;
  niches: string[];
  handles: Array<{
    platform: "YOUTUBE" | "INSTAGRAM";
    handle: string;
    followers: string;
    engagementRate: string;
    verified: boolean;
  }>;
  audience: {
    topCities: string;
    ageSplit: string;
    genderSplit: string;
  };
  portfolio: Array<{
    id: string;
    title: string;
    platform: "YOUTUBE" | "INSTAGRAM";
    views: string;
    ctrLabel: string;
  }>;
  reliabilityScore: number;
  stats: {
    completedDeals: number;
    breachedDeals: number;
    onTimeRate: string;
    complianceRate: string;
  };
  payoutDetails: {
    method: "UPI" | "BANK";
    upiId: string;
    accountHolder: string;
    accountLast4: string;
    ifsc: string;
    panMasked: string;
  };
}

export const INITIAL_CREATOR_PROFILE: CreatorProfileData = {
  displayName: "Aarchi Bhabhor",
  handle: "@aarchicreates",
  tierLabel: "TIER 1 · VERIFIED",
  tagline: "Crisp skincare routines, cozy aesthetic reels & high-intent product reviews",
  bio: "Mumbai-based digital creator partnering with clean D2C skincare, coffee, and tech brands. Known for studio daylight b-roll, ASMR transitions, and 100% on-time draft turnarounds.",
  niches: ["Skincare", "Lifestyle", "Streetwear", "Tech"],
  handles: [
    {
      platform: "YOUTUBE",
      handle: "@aarchicreates",
      followers: "148K Shorts Subs",
      engagementRate: "6.8%",
      verified: true
    },
    {
      platform: "INSTAGRAM",
      handle: "@aarchi.studio",
      followers: "92K Followers",
      engagementRate: "5.4%",
      verified: true
    }
  ],
  audience: {
    topCities: "Mumbai (28%), Bengaluru (21%), Delhi NCR (18%)",
    ageSplit: "18–24 (48%), 25–34 (41%), 35+ (11%)",
    genderSplit: "68% Female · 32% Male"
  },
  portfolio: [
    {
      id: "pf-1",
      title: "Morning Barrier Routine in Monsoon",
      platform: "YOUTUBE",
      views: "312K Views",
      ctrLabel: "4.6% Link CTR"
    },
    {
      id: "pf-2",
      title: "Desk Espresso Setup & ANC Tour",
      platform: "INSTAGRAM",
      views: "184K Plays",
      ctrLabel: "3.9% Link CTR"
    },
    {
      id: "pf-3",
      title: "3 Heavyweight Hoodie Fits Under ₹2K",
      platform: "YOUTUBE",
      views: "229K Views",
      ctrLabel: "5.1% Link CTR"
    }
  ],
  reliabilityScore: 98,
  stats: {
    completedDeals: 14,
    breachedDeals: 0,
    onTimeRate: "96%",
    complianceRate: "100%"
  },
  payoutDetails: {
    method: "UPI",
    upiId: "aar***@okhdfcbank",
    accountHolder: "Aarchi Bhabhor",
    accountLast4: "4821",
    ifsc: "HDFC0001294",
    panMasked: "ABCPS••••7K"
  }
};
