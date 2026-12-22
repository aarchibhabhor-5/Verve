// Shared domain data & formatting helpers for the Verve Brand Portal (matching PRD §§5-12)

export type CampaignStatus = "DRAFT" | "OPEN" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type CompensationType = "FIXED" | "AFFILIATE_CPC" | "BARTER_CASH";
export type DeliverableType = "REEL" | "SHORT" | "STORY" | "POST";

export type CollaborationStatus =
  | "APPLIED"
  | "ACCEPTED"
  | "DRAFT_SUBMITTED"
  | "CHANGES_REQUESTED"
  | "APPROVED_TO_POST"
  | "LIVE_MONITORING"
  | "BREACHED"
  | "COMPLETED"
  | "REJECTED"
  | "RELEASED";

export type OrgRole = "OWNER" | "CAMPAIGN_MANAGER" | "FINANCE_REVIEWER";

export interface CampaignRecord {
  id: string;
  code: string;
  title: string;
  productCategory: string;
  targetAudience: string;
  niches: string[];
  briefMarkdown: string;
  deliverables: Array<{ type: DeliverableType; count: number }>;
  requiredTags: { mentions: string[]; hashtags: string[] };
  compensationType: CompensationType;
  payoutPerCreatorPaise: number;
  cpcRatePaise: number;
  maxBonusPerCreatorPaise: number;
  barterDescription?: string;
  targetUrl: string;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  applicationDeadline: string;
  slots: number;
  slotsFilled: number;
  applicantCount: number;
  budgetTotalPaise: number;
  budgetCommittedPaise: number;
  status: CampaignStatus;
  coverImage?: string;
  createdAt: string;
}

export interface CategoryPresetImage {
  id: string;
  categoryLabel: string;
  niche: "Skincare" | "Lifestyle" | "Fitness" | "Streetwear" | "Tech";
  src: string;
  description: string;
}

export const CAMPAIGN_CATEGORY_IMAGES: CategoryPresetImage[] = [
  {
    id: "skincare",
    categoryLabel: "D2C Skincare",
    niche: "Skincare",
    src: "/images/campaigns/skincare-cover.jpg",
    description: "Amber serum bottle & travertine"
  },
  {
    id: "lifestyle",
    categoryLabel: "Food, Coffee & Lifestyle",
    niche: "Lifestyle",
    src: "/images/campaigns/lifestyle-cover.jpg",
    description: "Cold brew concentrate & iced glass"
  },
  {
    id: "fitness",
    categoryLabel: "Nutrition & Fitness",
    niche: "Fitness",
    src: "/images/campaigns/fitness-cover.jpg",
    description: "Protein sachets & gym shaker"
  },
  {
    id: "streetwear",
    categoryLabel: "Streetwear & Apparel",
    niche: "Streetwear",
    src: "/images/campaigns/streetwear-cover.jpg",
    description: "Varsity hoodie & low-top sneakers"
  },
  {
    id: "tech",
    categoryLabel: "Consumer Tech & Audio",
    niche: "Tech",
    src: "/images/campaigns/tech-cover.jpg",
    description: "Studio ANC headphones & desk mic"
  }
];

export function resolveCategoryCoverImage(categoryOrNiche: string): string {
  const lower = categoryOrNiche.toLowerCase();
  if (lower.includes("coffee") || lower.includes("lifestyle") || lower.includes("beverage") || lower.includes("food")) {
    return "/images/campaigns/lifestyle-cover.jpg";
  }
  if (lower.includes("fit") || lower.includes("nutri") || lower.includes("protein") || lower.includes("wellness")) {
    return "/images/campaigns/fitness-cover.jpg";
  }
  if (lower.includes("street") || lower.includes("apparel") || lower.includes("fashion") || lower.includes("hoodie")) {
    return "/images/campaigns/streetwear-cover.jpg";
  }
  if (lower.includes("tech") || lower.includes("audio") || lower.includes("gadget")) {
    return "/images/campaigns/tech-cover.jpg";
  }
  return "/images/campaigns/skincare-cover.jpg";
}

const CUSTOM_CAMPAIGNS_KEY = "verve_custom_campaigns_v1";

export function getCustomCampaigns(): CampaignRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_CAMPAIGNS_KEY);
    return raw ? (JSON.parse(raw) as CampaignRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomCampaign(campaign: CampaignRecord): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getCustomCampaigns().filter((c) => c.id !== campaign.id);
    localStorage.setItem(CUSTOM_CAMPAIGNS_KEY, JSON.stringify([campaign, ...existing]));
  } catch {
    // Ignore storage quota issues
  }
}

export interface ApplicantRecord {
  id: string;
  collabId: string;
  campaignId: string;
  name: string;
  handle: string;
  platform: "YOUTUBE" | "INSTAGRAM";
  followerCount: number;
  followerTier: "NANO" | "MICRO" | "MID";
  engagementRate: number;
  reliabilityScore: number;
  niche: string;
  bio: string;
  pitch: string;
  status: "APPLIED" | "ACCEPTED" | "REJECTED";
  appliedAt: string;
  audience: {
    topCities: string[];
    ageSplit: string;
    genderSplit: string;
  };
  stats: {
    completed: number;
    breached: number;
    onTimeDrafts: number;
    totalDrafts: number;
  };
  portfolio: Array<{ title: string; platform: string; views: string }>;
}

export interface DraftComment {
  id: string;
  timestampSec: number;
  authorName: string;
  authorRole: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface DraftVersion {
  version: number;
  processingStatus: "PENDING" | "PROCESSING" | "READY" | "FAILED";
  durationSec: number;
  fps: number;
  uploadedAt: string;
  decision: "PENDING" | "CHANGES_REQUESTED" | "APPROVED";
  comments: DraftComment[];
}

export interface CollaborationRecord {
  id: string;
  campaignId: string;
  campaignTitle: string;
  creatorName: string;
  creatorHandle: string;
  platform: "YOUTUBE" | "INSTAGRAM";
  status: CollaborationStatus;
  escrowLockedPaise: number;
  daysVerified: number;
  contractedDays: number;
  verifiedClicks: number;
  conversions: number;
  trackingSlug: string;
  livePostUrl?: string;
  breachReason?: string;
  drafts: DraftVersion[];
}

export interface WalletTransactionRecord {
  id: string;
  type: "DEPOSIT" | "ESCROW_LOCK" | "ESCROW_RELEASE" | "PAYOUT" | "REFUND";
  amountPaise: number;
  balanceAfterPaise: number;
  description: string;
  reference: string;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  number: string;
  collaborationId: string;
  campaignTitle: string;
  creatorName: string;
  creatorHandle: string;
  baseAmountPaise: number;
  clickBonusPaise: number;
  totalAmountPaise: number;
  tdsRate: number;
  tdsAmountPaise: number;
  netAmountPaise: number;
  status: "LOCKED" | "UNLOCKED" | "PAID" | "VOID";
  breachPendingResolution?: boolean;
  issuedAt: string;
  paidAt?: string;
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: OrgRole;
  joinedAt: string;
  status: "ACTIVE" | "PENDING_INVITE";
}

export function formatINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export const INITIAL_CAMPAIGNS: CampaignRecord[] = [
  {
    id: "cmp-2026-001",
    code: "CMP-2026-001",
    title: "Glow Hydration Serum",
    productCategory: "D2C Skincare",
    targetAudience: "Urban Gen-Z & Millennial skincare enthusiasts (18–32)",
    niches: ["Skincare", "Beauty", "Clean Routines"],
    briefMarkdown: `## Campaign Objective\nShowcase the **Glow Hydration Serum** morning texture test in natural daylight.\n\n### Mandatory Talking Points\n- Highlight 72-hour barrier hydration with hyaluronic & niacinamide complex\n- Show close-up dropper application on bare skin\n- Pin the unique tracking link in your pinned comment & description\n\n### Compliance\nMust include \`#ad\`, \`#SkinCareCo\`, and tag \`@skincareco.in\` in caption.`,
    deliverables: [
      { type: "SHORT", count: 1 },
      { type: "STORY", count: 1 }
    ],
    requiredTags: {
      mentions: ["@skincareco.in"],
      hashtags: ["#ad", "#GlowSerum", "#SkinCareCo"]
    },
    compensationType: "AFFILIATE_CPC",
    payoutPerCreatorPaise: 1500000,
    cpcRatePaise: 250,
    maxBonusPerCreatorPaise: 500000,
    targetUrl: "https://skincareco.in/products/glow-hydration-serum",
    liveDurationDays: 3,
    draftTurnaroundDays: 5,
    applicationDeadline: "2026-12-15",
    slots: 5,
    slotsFilled: 4,
    applicantCount: 14,
    budgetTotalPaise: 10000000,
    budgetCommittedPaise: 7500000,
    status: "ACTIVE",
    coverImage: "/images/campaigns/skincare-cover.jpg",
    createdAt: "2026-11-18T09:00:00Z"
  },
  {
    id: "cmp-2026-002",
    code: "CMP-2026-002",
    title: "Tranca Heavyweight Hoodie",
    productCategory: "Streetwear & Apparel",
    targetAudience: "College & young creative culture (18–26, Metro cities)",
    niches: ["Streetwear", "Fashion", "Lifestyle"],
    briefMarkdown: `## Campaign Objective\nFilm a 30–45s fit-check reel styling the **480 GSM Heavyweight Boxy Hoodie** in two distinct outfits.\n\n### Visual Guidelines\n- Keep logo embroidery clearly visible at frame 00:14+\n- Include promotional disclaimer cleanly in audio or on-screen text`,
    deliverables: [{ type: "REEL", count: 1 }],
    requiredTags: {
      mentions: ["@trancastreet"],
      hashtags: ["#ad", "#TrancaHeavyweight"]
    },
    compensationType: "FIXED",
    payoutPerCreatorPaise: 2000000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    targetUrl: "https://tranca.in/hoodie-drop",
    liveDurationDays: 5,
    draftTurnaroundDays: 7,
    applicationDeadline: "2026-12-20",
    slots: 6,
    slotsFilled: 6,
    applicantCount: 22,
    budgetTotalPaise: 12000000,
    budgetCommittedPaise: 12000000,
    status: "OPEN",
    coverImage: "/images/campaigns/streetwear-cover.jpg",
    createdAt: "2026-11-22T11:30:00Z"
  },
  {
    id: "cmp-2026-003",
    code: "CMP-2026-003",
    title: "HyperVolt Energy Crunch",
    productCategory: "Nutrition & Fitness",
    targetAudience: "Gym-goers, runners, and endurance athletes",
    niches: ["Fitness", "Nutrition", "Wellness"],
    briefMarkdown: `## Campaign Objective\nPre-workout unboxing & taste test featuring **HyperVolt Protein Crunch Bar**.\n\n### Deliverables\n- 1x YouTube Short with nutrition macro breakdown and tracking link`,
    deliverables: [{ type: "SHORT", count: 1 }],
    requiredTags: {
      mentions: ["@hypervoltnutrition"],
      hashtags: ["#ad", "#HyperVoltCrunch"]
    },
    compensationType: "FIXED",
    payoutPerCreatorPaise: 2000000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    targetUrl: "https://hypervolt.in/crunch",
    liveDurationDays: 3,
    draftTurnaroundDays: 4,
    applicationDeadline: "2026-11-28",
    slots: 3,
    slotsFilled: 3,
    applicantCount: 19,
    budgetTotalPaise: 6000000,
    budgetCommittedPaise: 6000000,
    status: "COMPLETED",
    coverImage: "/images/campaigns/fitness-cover.jpg",
    createdAt: "2026-11-02T08:00:00Z"
  },
  {
    id: "cmp-2026-004",
    code: "CMP-2026-004",
    title: "Winter Barrier Ceramide Balm",
    productCategory: "D2C Skincare",
    targetAudience: "Dry & sensitive skin audience across North India",
    niches: ["Skincare", "Dermatology", "Winter Care"],
    briefMarkdown: `## Campaign Draft\nWinter skin repair campaign focusing on overnight ceramide recovery balm.`,
    deliverables: [
      { type: "SHORT", count: 1 },
      { type: "POST", count: 1 }
    ],
    requiredTags: {
      mentions: ["@skincareco.in"],
      hashtags: ["#ad", "#WinterBarrier"]
    },
    compensationType: "BARTER_CASH",
    payoutPerCreatorPaise: 800000,
    cpcRatePaise: 0,
    maxBonusPerCreatorPaise: 0,
    barterDescription: "Full 4-step Winter Barrier Gift Hamper (worth ₹4,500) + ₹8,000 base fee",
    targetUrl: "https://skincareco.in/winter-balm",
    liveDurationDays: 7,
    draftTurnaroundDays: 7,
    applicationDeadline: "2026-12-30",
    slots: 8,
    slotsFilled: 0,
    applicantCount: 0,
    budgetTotalPaise: 6400000,
    budgetCommittedPaise: 0,
    status: "DRAFT",
    coverImage: "/images/campaigns/skincare-cover.jpg",
    createdAt: "2026-11-29T15:20:00Z"
  }
];

export const INITIAL_APPLICANTS: ApplicantRecord[] = [
  {
    id: "app-1",
    collabId: "collab-1",
    campaignId: "cmp-2026-001",
    name: "Pooja Sharma",
    handle: "@poojaglows",
    platform: "YOUTUBE",
    followerCount: 48200,
    followerTier: "MICRO",
    engagementRate: 6.4,
    reliabilityScore: 98,
    niche: "Skincare",
    bio: "Ingredient-first skincare reviewer breaking down serums, SPFs, and barrier health for Indian skin.",
    pitch: "I have a morning routine series averaging 35k organic Shorts views and high link CTR in pinned comments.",
    status: "ACCEPTED",
    appliedAt: "2026-11-19T10:15:00Z",
    audience: { topCities: ["Mumbai", "Bengaluru", "Delhi"], ageSplit: "18–24 (54%) · 25–34 (38%)", genderSplit: "78% Female · 22% Male" },
    stats: { completed: 11, breached: 0, onTimeDrafts: 11, totalDrafts: 11 },
    portfolio: [
      { title: "Vitamin C Oxidation Lab Test", platform: "YouTube Shorts", views: "64.2k" },
      { title: "Glass Skin AM Routine", platform: "YouTube Shorts", views: "41.8k" }
    ]
  },
  {
    id: "app-2",
    collabId: "collab-2",
    campaignId: "cmp-2026-001",
    name: "Aarchi Verma",
    handle: "@aarchicreates",
    platform: "YOUTUBE",
    followerCount: 72500,
    followerTier: "MID",
    engagementRate: 5.9,
    reliabilityScore: 96,
    niche: "Beauty",
    bio: "Aesthetic beauty storytelling & studio macro product cinematography.",
    pitch: "Excited to shoot macro dropper textures in natural window light with 4K frame-accurate pacing.",
    status: "ACCEPTED",
    appliedAt: "2026-11-20T14:30:00Z",
    audience: { topCities: ["Delhi", "Pune", "Hyderabad"], ageSplit: "18–24 (61%) · 25–34 (31%)", genderSplit: "82% Female · 18% Male" },
    stats: { completed: 9, breached: 0, onTimeDrafts: 9, totalDrafts: 9 },
    portfolio: [
      { title: "Hydration Mist Daylight Shoot", platform: "YouTube Shorts", views: "89.1k" },
      { title: "5-Min Desk Glow", platform: "Instagram Reel", views: "52.0k" }
    ]
  },
  {
    id: "app-3",
    collabId: "collab-apply-3",
    campaignId: "cmp-2026-001",
    name: "Meera Nair",
    handle: "@meeraskinlab",
    platform: "YOUTUBE",
    followerCount: 28900,
    followerTier: "MICRO",
    engagementRate: 7.2,
    reliabilityScore: 95,
    niche: "Skincare",
    bio: "Biotech grad explaining clinical actives without hype.",
    pitch: "Can break down your niacinamide + hyaluronic acid synergy with microscope skin hydration meter proof.",
    status: "APPLIED",
    appliedAt: "2026-11-26T09:10:00Z",
    audience: { topCities: ["Bengaluru", "Chennai", "Kochi"], ageSplit: "21–30 (68%)", genderSplit: "74% Female · 26% Male" },
    stats: { completed: 6, breached: 0, onTimeDrafts: 6, totalDrafts: 6 },
    portfolio: [
      { title: "Hydration Meter 24h Test", platform: "YouTube Shorts", views: "38.5k" }
    ]
  },
  {
    id: "app-4",
    collabId: "collab-apply-4",
    campaignId: "cmp-2026-001",
    name: "Diya Kapoor",
    handle: "@diyakapoor.edit",
    platform: "INSTAGRAM",
    followerCount: 8900,
    followerTier: "NANO",
    engagementRate: 9.1,
    reliabilityScore: 92,
    niche: "Clean Routines",
    bio: "Minimalist daily wellness, matcha mornings, and gentle skincare routines.",
    pitch: "Super high community trust with 9.1% engagement—happy to film an honest 7-day texture diary.",
    status: "APPLIED",
    appliedAt: "2026-11-27T16:45:00Z",
    audience: { topCities: ["Mumbai", "Jaipur", "Chandigarh"], ageSplit: "18–26 (72%)", genderSplit: "84% Female · 16% Male" },
    stats: { completed: 4, breached: 0, onTimeDrafts: 4, totalDrafts: 4 },
    portfolio: [
      { title: "No-Makeup Dewy Skin", platform: "Instagram Reel", views: "19.4k" }
    ]
  }
];

export const INITIAL_COLLABORATIONS: CollaborationRecord[] = [
  {
    id: "collab-1",
    campaignId: "cmp-2026-001",
    campaignTitle: "Glow Hydration Serum",
    creatorName: "Pooja Sharma",
    creatorHandle: "@poojaglows",
    platform: "YOUTUBE",
    status: "LIVE_MONITORING",
    escrowLockedPaise: 2000000,
    daysVerified: 2,
    contractedDays: 3,
    verifiedClicks: 1842,
    conversions: 47,
    trackingSlug: "glow-pooja-01",
    livePostUrl: "https://youtube.com/shorts/demo-glow-01",
    drafts: [
      {
        version: 1,
        processingStatus: "READY",
        durationSec: 42,
        fps: 30,
        uploadedAt: "2026-11-21T10:00:00Z",
        decision: "APPROVED",
        comments: [
          {
            id: "c-101",
            timestampSec: 12.4,
            authorName: "Arun Mehta",
            authorRole: "OWNER",
            text: "Lighting on the serum bottle looks super crisp!",
            resolved: true,
            createdAt: "2026-11-21T12:15:00Z"
          }
        ]
      }
    ]
  },
  {
    id: "collab-2",
    campaignId: "cmp-2026-002",
    campaignTitle: "Tranca Heavyweight Hoodie",
    creatorName: "Aarchi Verma",
    creatorHandle: "@aarchicreates",
    platform: "YOUTUBE",
    status: "DRAFT_SUBMITTED",
    escrowLockedPaise: 2000000,
    daysVerified: 0,
    contractedDays: 5,
    verifiedClicks: 0,
    conversions: 0,
    trackingSlug: "tranca-aarchi-02",
    drafts: [
      {
        version: 1,
        processingStatus: "READY",
        durationSec: 36,
        fps: 30,
        uploadedAt: "2026-11-24T09:30:00Z",
        decision: "CHANGES_REQUESTED",
        comments: [
          {
            id: "c-201",
            timestampSec: 14.02,
            authorName: "Arun Mehta",
            authorRole: "OWNER",
            text: "Hold the chest embroidery shot 1.5s longer so the stitch detail reads clearly.",
            resolved: true,
            createdAt: "2026-11-24T14:20:00Z"
          },
          {
            id: "c-202",
            timestampSec: 26.15,
            authorName: "Arun Mehta",
            authorRole: "OWNER",
            text: "Add #ad disclaimer badge clearly above the caption fold.",
            resolved: true,
            createdAt: "2026-11-24T14:22:00Z"
          }
        ]
      },
      {
        version: 2,
        processingStatus: "READY",
        durationSec: 38,
        fps: 30,
        uploadedAt: "2026-11-26T11:05:00Z",
        decision: "PENDING",
        comments: [
          {
            id: "c-203",
            timestampSec: 14.2,
            authorName: "Arun Mehta",
            authorRole: "OWNER",
            text: "Check chest logo framing on the revised cut before final approval.",
            resolved: false,
            createdAt: "2026-11-26T15:10:00Z"
          },
          {
            id: "c-204",
            timestampSec: 26.15,
            authorName: "Arun Mehta",
            authorRole: "OWNER",
            text: "Verify #ad disclaimer stays visible for at least 3 seconds.",
            resolved: false,
            createdAt: "2026-11-26T15:12:00Z"
          }
        ]
      }
    ]
  },
  {
    id: "collab-3",
    campaignId: "cmp-2026-002",
    campaignTitle: "Tranca Heavyweight Hoodie",
    creatorName: "Kabir Verma",
    creatorHandle: "@kabirstreets",
    platform: "YOUTUBE",
    status: "BREACHED",
    escrowLockedPaise: 2000000,
    daysVerified: 1,
    contractedDays: 5,
    verifiedClicks: 612,
    conversions: 9,
    trackingSlug: "tranca-kabir-03",
    livePostUrl: "https://youtube.com/shorts/demo-tranca-03",
    breachReason: "YouTube Data API check returned HTTP 404 (Video deleted on Day 2 of 5).",
    drafts: [
      {
        version: 1,
        processingStatus: "READY",
        durationSec: 34,
        fps: 30,
        uploadedAt: "2026-11-20T08:00:00Z",
        decision: "APPROVED",
        comments: []
      }
    ]
  },
  {
    id: "collab-4",
    campaignId: "cmp-2026-003",
    campaignTitle: "HyperVolt Energy Crunch",
    creatorName: "Rohan Mehra",
    creatorHandle: "@rohanfit",
    platform: "YOUTUBE",
    status: "COMPLETED",
    escrowLockedPaise: 0,
    daysVerified: 3,
    contractedDays: 3,
    verifiedClicks: 2410,
    conversions: 83,
    trackingSlug: "hypervolt-rohan-04",
    livePostUrl: "https://youtube.com/shorts/demo-hypervolt-04",
    drafts: [
      {
        version: 1,
        processingStatus: "READY",
        durationSec: 29,
        fps: 30,
        uploadedAt: "2026-11-08T10:00:00Z",
        decision: "APPROVED",
        comments: []
      }
    ]
  }
];

export const INITIAL_WALLET = {
  walletBalancePaise: 9500000, // ₹95,000 available
  lockedBalancePaise: 16000000, // ₹1,60,000 locked in escrow
};

export const INITIAL_TRANSACTIONS: WalletTransactionRecord[] = [
  {
    id: "tx-1",
    type: "DEPOSIT",
    amountPaise: 25000000,
    balanceAfterPaise: 25000000,
    description: "Organization Escrow Reserve Top-Up (Simulated)",
    reference: "DEP-2026-1101",
    createdAt: "2026-11-01T10:00:00Z"
  },
  {
    id: "tx-2",
    type: "ESCROW_LOCK",
    amountPaise: -2000000,
    balanceAfterPaise: 23000000,
    description: "Escrow locked for Pooja Sharma · Glow Hydration Serum",
    reference: "LCK-COL-01",
    createdAt: "2026-11-19T11:15:00Z"
  },
  {
    id: "tx-3",
    type: "ESCROW_LOCK",
    amountPaise: -2000000,
    balanceAfterPaise: 21000000,
    description: "Escrow locked for Kabir Verma · Tranca Heavyweight Hoodie",
    reference: "LCK-COL-03",
    createdAt: "2026-11-20T09:00:00Z"
  },
  {
    id: "tx-4",
    type: "ESCROW_RELEASE",
    amountPaise: 6000000,
    balanceAfterPaise: 15500000,
    description: "3-Day Verification Completed · HyperVolt Energy Crunch",
    reference: "REL-CF-2026-0001",
    createdAt: "2026-11-15T16:40:00Z"
  },
  {
    id: "tx-5",
    type: "PAYOUT",
    amountPaise: -6000000,
    balanceAfterPaise: 9500000,
    description: "Invoice CF-2026-0001 settled to Rohan Mehra (Net ₹54,000 + ₹6,000 TDS)",
    reference: "PAY-CF-2026-0001",
    createdAt: "2026-11-15T16:45:00Z"
  }
];

export const INITIAL_INVOICES: InvoiceRecord[] = [
  {
    id: "inv-1",
    number: "CF-2026-0001",
    collaborationId: "collab-4",
    campaignTitle: "HyperVolt Energy Crunch",
    creatorName: "Rohan Mehra",
    creatorHandle: "@rohanfit",
    baseAmountPaise: 6000000,
    clickBonusPaise: 0,
    totalAmountPaise: 6000000,
    tdsRate: 0.1,
    tdsAmountPaise: 600000,
    netAmountPaise: 5400000,
    status: "PAID",
    issuedAt: "2026-11-15T16:40:00Z",
    paidAt: "2026-11-15T16:45:00Z"
  },
  {
    id: "inv-2",
    number: "CF-2026-0002",
    collaborationId: "collab-1",
    campaignTitle: "Glow Hydration Serum",
    creatorName: "Pooja Sharma",
    creatorHandle: "@poojaglows",
    baseAmountPaise: 1500000,
    clickBonusPaise: 460500,
    totalAmountPaise: 1960500,
    tdsRate: 0.1,
    tdsAmountPaise: 196050,
    netAmountPaise: 1764450,
    status: "LOCKED",
    issuedAt: "2026-11-19T11:15:00Z"
  },
  {
    id: "inv-3",
    number: "CF-2026-0003",
    collaborationId: "collab-3",
    campaignTitle: "Tranca Heavyweight Hoodie",
    creatorName: "Kabir Verma",
    creatorHandle: "@kabirstreets",
    baseAmountPaise: 2000000,
    clickBonusPaise: 0,
    totalAmountPaise: 2000000,
    tdsRate: 0.1,
    tdsAmountPaise: 200000,
    netAmountPaise: 1800000,
    status: "LOCKED",
    breachPendingResolution: true,
    issuedAt: "2026-11-20T09:00:00Z"
  },
  {
    id: "inv-4",
    number: "CF-2026-0004",
    collaborationId: "collab-5",
    campaignTitle: "Glow Hydration Serum",
    creatorName: "Neha Kulkarni",
    creatorHandle: "@nehaskindiary",
    baseAmountPaise: 1500000,
    clickBonusPaise: 320000,
    totalAmountPaise: 1820000,
    tdsRate: 0.1,
    tdsAmountPaise: 182000,
    netAmountPaise: 1638000,
    status: "UNLOCKED",
    issuedAt: "2026-11-28T14:00:00Z"
  }
];

export const INITIAL_TEAM_MEMBERS: TeamMemberRecord[] = [
  {
    id: "mem-1",
    name: "Arun Mehta",
    email: "arun@skincareco.in",
    role: "OWNER",
    joinedAt: "2026-10-12T08:00:00Z",
    status: "ACTIVE"
  },
  {
    id: "mem-2",
    name: "Riya Deshmukh",
    email: "riya@skincareco.in",
    role: "CAMPAIGN_MANAGER",
    joinedAt: "2026-10-18T11:20:00Z",
    status: "ACTIVE"
  },
  {
    id: "mem-3",
    name: "Siddharth Rao",
    email: "finance@skincareco.in",
    role: "FINANCE_REVIEWER",
    joinedAt: "2026-10-25T14:45:00Z",
    status: "ACTIVE"
  },
  {
    id: "mem-4",
    name: "kavya@skincareco.in",
    email: "kavya@skincareco.in",
    role: "CAMPAIGN_MANAGER",
    joinedAt: "2026-11-29T09:30:00Z",
    status: "PENDING_INVITE"
  }
];

export const CLICK_TIMESERIES_DEMO = [
  { day: "Day 1", clicks: 412, conversions: 11 },
  { day: "Day 2", clicks: 684, conversions: 19 },
  { day: "Day 3", clicks: 910, conversions: 28 },
  { day: "Day 4", clicks: 765, conversions: 21 },
  { day: "Day 5", clicks: 1120, conversions: 35 },
  { day: "Day 6", clicks: 973, conversions: 25 }
];
