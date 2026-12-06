import { CollaborationStatus, formatINR } from "./brandMockData";

export { formatINR };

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
