import path from "path";
import dotenv from "dotenv";
import { Types } from "mongoose";
import {
  calculateSettlementMath,
  type CampaignStatus,
  type CollaborationStatus,
  type CompensationType,
  type DeliverableType,
  type NotificationType,
  type OrgRole,
  type SocialPlatform
} from "@verve/shared";
import { connectMongo, disconnectMongo } from "../db/mongo";
import {
  CampaignModel,
  ClickEventModel,
  CollaborationModel,
  DemoPostModel,
  InviteModel,
  InvoiceModel,
  NotificationModel,
  OrganizationModel,
  UserModel,
  WalletTransactionModel,
  type CampaignDocument
} from "../models";
import { hashPassword, hashToken } from "../utils/crypto";

export const SEED_DEMO_PASSWORD = "Demo@1234";

export interface SeedSummary {
  organizations: number;
  brands: number;
  creators: number;
  campaigns: number;
  collaborations: number;
  invoices: number;
  walletTransactions: number;
  clickEvents: number;
  notifications: number;
  demoPosts: number;
  invites: number;
}

interface SeedCreatorSpec {
  email: string;
  name: string;
  displayName: string;
  handle: string;
  platform: SocialPlatform;
  followers: number;
  engagementRate: number;
  niches: string[];
  tagline: string;
  bio: string;
  reliabilityScore: number;
  completed: number;
  breached: number;
  upiId: string;
  panMasked: string;
  topCities: string[];
  ageSplit: string[];
  genderSplit: string[];
}

interface SeedCampaignSpec {
  code: string;
  orgSlug: "skincare-co" | "tranca-streetwear";
  title: string;
  productCategory: string;
  targetAudience: string;
  niches: string[];
  coverImage: string;
  briefMarkdown: string;
  deliverables: Array<{ type: DeliverableType; count: number; durationNote?: string }>;
  mentions: string[];
  hashtags: string[];
  compensationType: CompensationType;
  payoutPerCreator: number;
  cpcRate: number;
  maxBonusPerCreator: number;
  barterDescription?: string;
  targetUrl: string;
  liveDurationDays: number;
  draftTurnaroundDays: number;
  slots: number;
  status: CampaignStatus;
  deadlineDaysFromNow: number;
}

const CREATOR_SPECS: SeedCreatorSpec[] = [
  {
    email: "creator@demo.com",
    name: "Aarchi Bhabhor",
    displayName: "Aarchi Bhabhor",
    handle: "@aarchicreates",
    platform: "YOUTUBE",
    followers: 148_000,
    engagementRate: 4.8,
    niches: ["Skincare", "Lifestyle", "Streetwear", "Tech"],
    tagline: "Skincare, Everyday Lifestyle & Honest D2C Reviews · Mumbai",
    bio: "Short-form storyteller producing high-retention YouTube Shorts & Instagram Reels for Indian D2C skincare, coffee, wellness, and streetwear launches.",
    reliabilityScore: 98,
    completed: 12,
    breached: 0,
    upiId: "aarchi@okhdfcbank",
    panMasked: "ABCPB1234F",
    topCities: ["Mumbai (28%)", "Bengaluru (21%)", "Delhi NCR (18%)"],
    ageSplit: ["18-24 (48%)", "25-34 (41%)", "35+ (11%)"],
    genderSplit: ["68% Female", "32% Male"]
  },
  {
    email: "aarchi@creators.in",
    name: "Aarchi Bhabhor",
    displayName: "Aarchi Bhabhor",
    handle: "@aarchibhabhor",
    platform: "INSTAGRAM",
    followers: 62_000,
    engagementRate: 4.2,
    niches: ["Skincare", "Lifestyle"],
    tagline: "Routine storytelling & monsoon skincare rituals · Mumbai",
    bio: "Verified Verve creator showcasing ingredient breakdowns and real skin texture routines.",
    reliabilityScore: 96,
    completed: 8,
    breached: 0,
    upiId: "aarchi.ig@okaxis",
    panMasked: "ABCPB1234F",
    topCities: ["Mumbai (30%)", "Pune (22%)", "Bengaluru (17%)"],
    ageSplit: ["18-24 (50%)", "25-34 (38%)", "35+ (12%)"],
    genderSplit: ["71% Female", "29% Male"]
  },
  {
    email: "pooja@creators.in",
    name: "Pooja Sharma",
    displayName: "Pooja Sharma",
    handle: "@poojaglows",
    platform: "YOUTUBE",
    followers: 94_000,
    engagementRate: 5.1,
    niches: ["Skincare", "Lifestyle"],
    tagline: "Ingredient-first skincare Shorts · Delhi NCR",
    bio: "Dermat-tested product routines and 60s explainer reels with consistently strong click-through.",
    reliabilityScore: 95,
    completed: 10,
    breached: 0,
    upiId: "pooja@okicici",
    panMasked: "PQRST5678K",
    topCities: ["Delhi NCR (32%)", "Jaipur (19%)", "Mumbai (16%)"],
    ageSplit: ["18-24 (45%)", "25-34 (44%)", "35+ (11%)"],
    genderSplit: ["74% Female", "26% Male"]
  },
  {
    email: "rohan@creators.in",
    name: "Rohan Kulkarni",
    displayName: "Rohan Kulkarni",
    handle: "@rohanbrews",
    platform: "YOUTUBE",
    followers: 38_500,
    engagementRate: 4.5,
    niches: ["Food & Coffee", "Lifestyle", "Tech"],
    tagline: "Home barista & desk setup creator · Bengaluru",
    bio: "Slow mornings, iced cold brew recipes, and clean desk audio gear reviews.",
    reliabilityScore: 92,
    completed: 6,
    breached: 0,
    upiId: "rohan@ybl",
    panMasked: "ROHNK4321L",
    topCities: ["Bengaluru (35%)", "Pune (22%)", "Hyderabad (18%)"],
    ageSplit: ["18-24 (39%)", "25-34 (51%)", "35+ (10%)"],
    genderSplit: ["44% Female", "56% Male"]
  },
  {
    email: "meera@creators.in",
    name: "Meera Nair",
    displayName: "Meera Nair",
    handle: "@meerafit",
    platform: "INSTAGRAM",
    followers: 54_000,
    engagementRate: 4.3,
    niches: ["Fitness", "Lifestyle"],
    tagline: "Strength coach & plant protein creator · Kochi",
    bio: "Realistic high-protein recipes and busy workday workouts.",
    reliabilityScore: 94,
    completed: 7,
    breached: 0,
    upiId: "meera@okhdfcbank",
    panMasked: "MEERN8765M",
    topCities: ["Kochi (24%)", "Bengaluru (29%)", "Chennai (19%)"],
    ageSplit: ["18-24 (42%)", "25-34 (47%)", "35+ (11%)"],
    genderSplit: ["61% Female", "39% Male"]
  },
  {
    email: "dev@creators.in",
    name: "Dev Malhotra",
    displayName: "Dev Malhotra",
    handle: "@devdrops",
    platform: "YOUTUBE",
    followers: 29_000,
    engagementRate: 3.7,
    niches: ["Streetwear", "Tech"],
    tagline: "Sneaker & heavyweight hoodie fit checks · Gurugram",
    bio: "Monthly sneaker rotations and streetwear fabric closeups.",
    reliabilityScore: 76,
    completed: 3,
    breached: 1,
    upiId: "dev@paytm",
    panMasked: "DEVML9911Q",
    topCities: ["Delhi NCR (41%)", "Chandigarh (21%)", "Mumbai (18%)"],
    ageSplit: ["18-24 (62%)", "25-34 (31%)", "35+ (7%)"],
    genderSplit: ["28% Female", "72% Male"]
  },
  {
    email: "ananya@creators.in",
    name: "Ananya Iyer",
    displayName: "Ananya Iyer",
    handle: "@ananyaskinnotes",
    platform: "YOUTUBE",
    followers: 18_400,
    engagementRate: 5.4,
    niches: ["Skincare", "Lifestyle"],
    tagline: "Micro barrier-repair & sunscreen reviews · Chennai",
    bio: "Micro creator focused on humid-weather skincare routines.",
    reliabilityScore: 97,
    completed: 5,
    breached: 0,
    upiId: "ananya@okaxis",
    panMasked: "ANANY3344R",
    topCities: ["Chennai (34%)", "Bengaluru (26%)", "Hyderabad (16%)"],
    ageSplit: ["18-24 (49%)", "25-34 (40%)", "35+ (11%)"],
    genderSplit: ["76% Female", "24% Male"]
  },
  {
    email: "kabir.c@creators.in",
    name: "Kabir Singhania",
    displayName: "Kabir Singhania",
    handle: "@kabirsoundlab",
    platform: "YOUTUBE",
    followers: 82_000,
    engagementRate: 4.1,
    niches: ["Tech", "Lifestyle"],
    tagline: "Studio acoustics, ANC audio & creator setups · Mumbai",
    bio: "Binaural mic comparisons and honest headphone tear-downs.",
    reliabilityScore: 91,
    completed: 9,
    breached: 0,
    upiId: "kabir@okicici",
    panMasked: "KABIR2211P",
    topCities: ["Mumbai (29%)", "Bengaluru (26%)", "Pune (17%)"],
    ageSplit: ["18-24 (41%)", "25-34 (49%)", "35+ (10%)"],
    genderSplit: ["32% Female", "68% Male"]
  },
  {
    email: "tara@creators.in",
    name: "Tara Deshmukh",
    displayName: "Tara Deshmukh",
    handle: "@taramatcha",
    platform: "INSTAGRAM",
    followers: 8_900,
    engagementRate: 6.2,
    niches: ["Food & Coffee", "Skincare", "Lifestyle"],
    tagline: "Nano ceremonial matcha & slow lifestyle · Pune",
    bio: "Aesthetic morning pour clips with ultra-high bookmark rate.",
    reliabilityScore: 95,
    completed: 4,
    breached: 0,
    upiId: "tara@ybl",
    panMasked: "TARAD5522N",
    topCities: ["Pune (36%)", "Mumbai (29%)", "Bengaluru (15%)"],
    ageSplit: ["18-24 (54%)", "25-34 (37%)", "35+ (9%)"],
    genderSplit: ["69% Female", "31% Male"]
  },
  {
    email: "ishaan@creators.in",
    name: "Ishaan Chatterjee",
    displayName: "Ishaan Chatterjee",
    handle: "@ishaangrinds",
    platform: "YOUTUBE",
    followers: 24_000,
    engagementRate: 4.6,
    niches: ["Fitness", "Food & Coffee"],
    tagline: "Marathon fuel & cold brew hacks · Kolkata",
    bio: "5am running club diaries and endurance nutrition.",
    reliabilityScore: 89,
    completed: 4,
    breached: 0,
    upiId: "ishaan@okhdfcbank",
    panMasked: "ISHNC7171B",
    topCities: ["Kolkata (37%)", "Bengaluru (22%)", "Mumbai (15%)"],
    ageSplit: ["18-24 (46%)", "25-34 (44%)", "35+ (10%)"],
    genderSplit: ["39% Female", "61% Male"]
  },
  {
    email: "sanya@creators.in",
    name: "Sanya Arora",
    displayName: "Sanya Arora",
    handle: "@sanyastreet",
    platform: "INSTAGRAM",
    followers: 44_200,
    engagementRate: 4.9,
    niches: ["Streetwear", "Lifestyle"],
    tagline: "Oversized fits & thrift styling · New Delhi",
    bio: "Three-ways-to-style Reels driving measurable D2C cart links.",
    reliabilityScore: 93,
    completed: 6,
    breached: 0,
    upiId: "sanya@okaxis",
    panMasked: "SANYA8833D",
    topCities: ["Delhi NCR (43%)", "Mumbai (20%)", "Chandigarh (14%)"],
    ageSplit: ["18-24 (58%)", "25-34 (34%)", "35+ (8%)"],
    genderSplit: ["64% Female", "36% Male"]
  },
  {
    email: "aditya@creators.in",
    name: "Aditya Menon",
    displayName: "Aditya Menon",
    handle: "@adityatechs",
    platform: "YOUTUBE",
    followers: 6_800,
    engagementRate: 5.8,
    niches: ["Tech", "Fitness"],
    tagline: "Nano wearable tech & recovery metrics · Bengaluru",
    bio: "Concise benchmark Shorts comparing smart rings and wearables.",
    reliabilityScore: 94,
    completed: 3,
    breached: 0,
    upiId: "aditya@ybl",
    panMasked: "ADITY4499K",
    topCities: ["Bengaluru (38%)", "Hyderabad (21%)", "Chennai (17%)"],
    ageSplit: ["18-24 (37%)", "25-34 (52%)", "35+ (11%)"],
    genderSplit: ["31% Female", "69% Male"]
  },
  {
    email: "zoya@creators.in",
    name: "Zoya Khan",
    displayName: "Zoya Khan",
    handle: "@zoyaglowlab",
    platform: "YOUTUBE",
    followers: 73_000,
    engagementRate: 4.7,
    niches: ["Skincare", "Food & Coffee"],
    tagline: "Clean formulations & skin diet creator · Hyderabad",
    bio: "Lab-backed skincare ingredients and gut-friendly drink recipes.",
    reliabilityScore: 96,
    completed: 8,
    breached: 0,
    upiId: "zoya@okicici",
    panMasked: "ZOYAK6600W",
    topCities: ["Hyderabad (33%)", "Mumbai (23%)", "Bengaluru (20%)"],
    ageSplit: ["18-24 (44%)", "25-34 (46%)", "35+ (10%)"],
    genderSplit: ["72% Female", "28% Male"]
  },
  {
    email: "arjun.c@creators.in",
    name: "Arjun Rathore",
    displayName: "Arjun Rathore",
    handle: "@arjuniron",
    platform: "YOUTUBE",
    followers: 58_000,
    engagementRate: 4.0,
    niches: ["Fitness", "Streetwear"],
    tagline: "Hybrid athlete & gymwear testing · Jaipur",
    bio: "Sweat-test Shorts and honest protein bioavailability breakdowns.",
    reliabilityScore: 88,
    completed: 5,
    breached: 0,
    upiId: "arjun@paytm",
    panMasked: "ARJUN9191Z",
    topCities: ["Jaipur (29%)", "Delhi NCR (27%)", "Pune (18%)"],
    ageSplit: ["18-24 (51%)", "25-34 (40%)", "35+ (9%)"],
    genderSplit: ["29% Female", "71% Male"]
  },
  {
    email: "kavya@creators.in",
    name: "Kavya Shetty",
    displayName: "Kavya Shetty",
    handle: "@kavyacedits",
    platform: "INSTAGRAM",
    followers: 9_400,
    engagementRate: 6.4,
    niches: ["Skincare", "Streetwear"],
    tagline: "Nano GRWM & everyday minimal fits · Bengaluru",
    bio: "Crisp vertical edits with studio-lit transitions.",
    reliabilityScore: 92,
    completed: 3,
    breached: 0,
    upiId: "kavya@okhdfcbank",
    panMasked: "KAVYA5050T",
    topCities: ["Bengaluru (34%)", "Mangaluru (21%)", "Mumbai (19%)"],
    ageSplit: ["18-24 (56%)", "25-34 (35%)", "35+ (9%)"],
    genderSplit: ["70% Female", "30% Male"]
  },
  {
    email: "nikhil@creators.in",
    name: "Nikhil Bansal",
    displayName: "Nikhil Bansal",
    handle: "@nikhilgearbox",
    platform: "YOUTUBE",
    followers: 33_200,
    engagementRate: 4.4,
    niches: ["Tech", "Streetwear"],
    tagline: "Everyday carry, EDC pouches & techwear · Noida",
    bio: "Clean desk and commuter tech carry breakdowns.",
    reliabilityScore: 90,
    completed: 5,
    breached: 0,
    upiId: "nikhil@okaxis",
    panMasked: "NIKHL1188S",
    topCities: ["Delhi NCR (39%)", "Bengaluru (22%)", "Mumbai (16%)"],
    ageSplit: ["18-24 (43%)", "25-34 (47%)", "35+ (10%)"],
    genderSplit: ["27% Female", "73% Male"]
  },
  {
    email: "priya@creators.in",
    name: "Priya Hegde",
    displayName: "Priya Hegde",
    handle: "@priyaroasts",
    platform: "YOUTUBE",
    followers: 15_900,
    engagementRate: 5.2,
    niches: ["Food & Coffee", "Lifestyle"],
    tagline: "Micro specialty coffee & kitchen tech · Pune",
    bio: "30-second iced latte recipes and honest grinder comparisons.",
    reliabilityScore: 96,
    completed: 4,
    breached: 0,
    upiId: "priya@ybl",
    panMasked: "PRIYA3030G",
    topCities: ["Pune (31%)", "Mumbai (26%)", "Bengaluru (22%)"],
    ageSplit: ["18-24 (41%)", "25-34 (48%)", "35+ (11%)"],
    genderSplit: ["59% Female", "41% Male"]
  },
  {
    email: "siddharth@creators.in",
    name: "Siddharth Rao",
    displayName: "Siddharth Rao",
    handle: "@sidlifts",
    platform: "INSTAGRAM",
    followers: 7_500,
    engagementRate: 6.0,
    niches: ["Fitness"],
    tagline: "Nano kettlebell & mobility coach · Hyderabad",
    bio: "Simple 45s form cues and clean hydration reviews.",
    reliabilityScore: 91,
    completed: 2,
    breached: 0,
    upiId: "sid@okicici",
    panMasked: "SIDDR7788J",
    topCities: ["Hyderabad (36%)", "Bengaluru (28%)", "Chennai (14%)"],
    ageSplit: ["18-24 (47%)", "25-34 (43%)", "35+ (10%)"],
    genderSplit: ["34% Female", "66% Male"]
  },
  {
    email: "naina@creators.in",
    name: "Naina Oberoi",
    displayName: "Naina Oberoi",
    handle: "@nainatone",
    platform: "YOUTUBE",
    followers: 47_600,
    engagementRate: 4.8,
    niches: ["Skincare", "Fitness", "Lifestyle"],
    tagline: "Post-workout skin & sweatproof routines · Mumbai",
    bio: "Bridge between active fitness lifestyles and gentle barrier skincare.",
    reliabilityScore: 95,
    completed: 7,
    breached: 0,
    upiId: "naina@okhdfcbank",
    panMasked: "NAINA6161C",
    topCities: ["Mumbai (33%)", "Pune (21%)", "Delhi NCR (19%)"],
    ageSplit: ["18-24 (46%)", "25-34 (45%)", "35+ (9%)"],
    genderSplit: ["73% Female", "27% Male"]
  },
  {
    email: "varun@creators.in",
    name: "Varun Sengupta",
    displayName: "Varun Sengupta",
    handle: "@varunbuilds",
    platform: "YOUTUBE",
    followers: 21_500,
    engagementRate: 4.2,
    niches: ["Tech", "Food & Coffee"],
    tagline: "Productivity tools & espresso setups · Bengaluru",
    bio: "Minimalist studio tours and focus workflow clips.",
    reliabilityScore: 93,
    completed: 4,
    breached: 0,
    upiId: "varun@paytm",
    panMasked: "VARUN2424V",
    topCities: ["Bengaluru (40%)", "Mumbai (19%)", "Hyderabad (16%)"],
    ageSplit: ["18-24 (35%)", "25-34 (54%)", "35+ (11%)"],
    genderSplit: ["30% Female", "70% Male"]
  }
];

const CAMPAIGN_SPECS: SeedCampaignSpec[] = [
  {
    code: "CMP-2026-001",
    orgSlug: "skincare-co",
    title: "Glow Hydration Serum",
    productCategory: "D2C Skincare",
    targetAudience: "Urban Gen-Z & Millennial skincare buyers (20-34)",
    niches: ["Skincare", "Lifestyle"],
    coverImage: "/images/campaigns/skincare-cover.jpg",
    briefMarkdown:
      "Demonstrate the 3-drop morning hydration ritual before sunscreen. Show clear bottle label in first 5s, highlight niacinamide + hyaluronic complex, and place tracking link in pinned comment with #ad.",
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "45s" },
      { type: "STORY", count: 1, durationNote: "15s" }
    ],
    mentions: ["@skincareco"],
    hashtags: ["#GlowSerum", "#ad"],
    compensationType: "AFFILIATE_CPC",
    payoutPerCreator: 1_500_000,
    cpcRate: 300,
    maxBonusPerCreator: 600_000,
    targetUrl: "https://skincare.co/products/glow-hydration-serum",
    liveDurationDays: 3,
    draftTurnaroundDays: 5,
    slots: 5,
    status: "ACTIVE",
    deadlineDaysFromNow: 18
  },
  {
    code: "CMP-2026-002",
    orgSlug: "tranca-streetwear",
    title: "Tranca Heavyweight Hoodie",
    productCategory: "Streetwear & Apparel",
    targetAudience: "Metro college & streetwear enthusiasts (18-28)",
    niches: ["Streetwear", "Lifestyle"],
    coverImage: "/images/campaigns/streetwear-cover.jpg",
    briefMarkdown:
      "Film a natural-light fit check featuring the 480gsm French Terry Tranca chest embroidery. Keep the mandatory #ad disclosure clearly readable for at least 3 seconds.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "45s" }],
    mentions: ["@trancastreet"],
    hashtags: ["#StreetwearDrop", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 2_000_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://tranca.co/drop/heavyweight-hoodie",
    liveDurationDays: 5,
    draftTurnaroundDays: 4,
    slots: 4,
    status: "ACTIVE",
    deadlineDaysFromNow: 14
  },
  {
    code: "CMP-2026-003",
    orgSlug: "skincare-co",
    title: "Glow Dewy Mist Launch",
    productCategory: "D2C Skincare",
    targetAudience: "Makeup + skincare hybrid shoppers across Tier-1 cities",
    niches: ["Skincare", "Lifestyle"],
    coverImage: "/images/campaigns/skincare-cover.jpg",
    briefMarkdown:
      "Capture fine-mist dispersion over makeup in daylight. Emphasize non-sticky ceramide refresh and attach your Verve short link in description with #ad.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "40s" }],
    mentions: ["@skincareco"],
    hashtags: ["#GlowMist", "#ad"],
    compensationType: "AFFILIATE_CPC",
    payoutPerCreator: 1_500_000,
    cpcRate: 250,
    maxBonusPerCreator: 500_000,
    targetUrl: "https://skincare.co/products/glow-dewy-mist",
    liveDurationDays: 3,
    draftTurnaroundDays: 5,
    slots: 6,
    status: "OPEN",
    deadlineDaysFromNow: 21
  },
  {
    code: "CMP-2026-004",
    orgSlug: "skincare-co",
    title: "HyperVolt Energy Crunch",
    productCategory: "Nutrition & Fitness",
    targetAudience: "Busy professionals & gym-goers seeking clean pre-workout energy",
    niches: ["Fitness", "Lifestyle"],
    coverImage: "/images/campaigns/fitness-cover.jpg",
    briefMarkdown:
      "Show the snap texture & pre-session energy boost with clear #ad caption tag across all contracted verification days.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "35s" }],
    mentions: ["@hypervoltnutrition"],
    hashtags: ["#HyperVolt", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 6_000_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://hypervolt.in/crunch",
    liveDurationDays: 3,
    draftTurnaroundDays: 4,
    slots: 2,
    status: "COMPLETED",
    deadlineDaysFromNow: -2
  },
  {
    code: "CMP-2026-005",
    orgSlug: "skincare-co",
    title: "Kopi Craft Cold Brew Launch",
    productCategory: "Food, Coffee & Lifestyle",
    targetAudience: "Remote professionals & iced-coffee lovers (22-35)",
    niches: ["Food & Coffee", "Lifestyle"],
    coverImage: "/images/campaigns/lifestyle-cover.jpg",
    briefMarkdown:
      "15-second iced oat cold-brew pour at morning desk. Mention Chikkamagaluru single-estate beans and include your attribution tracking link + #ad.",
    deliverables: [
      { type: "SHORT", count: 1, durationNote: "30s" },
      { type: "POST", count: 1 }
    ],
    mentions: ["@kopicraft"],
    hashtags: ["#ColdBrewRitual", "#ad"],
    compensationType: "AFFILIATE_CPC",
    payoutPerCreator: 1_800_000,
    cpcRate: 350,
    maxBonusPerCreator: 700_000,
    targetUrl: "https://kopicraft.in/cold-brew",
    liveDurationDays: 4,
    draftTurnaroundDays: 5,
    slots: 5,
    status: "OPEN",
    deadlineDaysFromNow: 25
  },
  {
    code: "CMP-2026-006",
    orgSlug: "tranca-streetwear",
    title: "Krono ANC Studio Headphones",
    productCategory: "Consumer Tech & Audio",
    targetAudience: "Video editors, developers & audiophiles (20-36)",
    niches: ["Tech", "Lifestyle"],
    coverImage: "/images/campaigns/tech-cover.jpg",
    briefMarkdown:
      "Record a cafe-to-quiet ANC toggle test demonstrating mic clarity and matte headband comfort. Pin link + #ad disclosure.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "50s" }],
    mentions: ["@kronoaudio"],
    hashtags: ["#KronoANC", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 2_500_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://kronoaudio.com/studio-anc",
    liveDurationDays: 5,
    draftTurnaroundDays: 6,
    slots: 4,
    status: "OPEN",
    deadlineDaysFromNow: 24
  },
  {
    code: "CMP-2026-007",
    orgSlug: "skincare-co",
    title: "Aurelia Ceramide Barrier Cream",
    productCategory: "D2C Skincare",
    targetAudience: "Sensitive-skin & actives users (21-35)",
    niches: ["Skincare"],
    coverImage: "/images/campaigns/skincare-cover.jpg",
    briefMarkdown:
      "Texture swipe on damp skin showing rapid absorption with zero white cast. Keep #ad disclosure pinned in caption for 4 verification days.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "40s" }],
    mentions: ["@skincareco"],
    hashtags: ["#BarrierFirst", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 1_600_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://skincare.co/products/ceramide-cream",
    liveDurationDays: 4,
    draftTurnaroundDays: 4,
    slots: 4,
    status: "OPEN",
    deadlineDaysFromNow: 20
  },
  {
    code: "CMP-2026-008",
    orgSlug: "skincare-co",
    title: "VerveBrew Matcha Ritual Tin",
    productCategory: "Food, Coffee & Lifestyle",
    targetAudience: "Wellness-minded creators & calm-energy seekers (20-34)",
    niches: ["Food & Coffee", "Lifestyle", "Skincare"],
    coverImage: "/images/campaigns/lifestyle-cover.jpg",
    briefMarkdown:
      "Whisk-to-glass ceremonial Uji matcha moment showing jitter-free morning focus. Include #ad disclosure in caption.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "35s" }],
    mentions: ["@vervebrew"],
    hashtags: ["#MatchaRitual", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 1_400_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://vervebrew.in/matcha",
    liveDurationDays: 4,
    draftTurnaroundDays: 4,
    slots: 6,
    status: "OPEN",
    deadlineDaysFromNow: 28
  },
  {
    code: "CMP-2026-009",
    orgSlug: "tranca-streetwear",
    title: "Tranca Cargo Parachute Drop",
    productCategory: "Streetwear & Apparel",
    targetAudience: "Youth streetwear & festival fashion audiences",
    niches: ["Streetwear"],
    coverImage: "/images/campaigns/streetwear-cover.jpg",
    briefMarkdown:
      "Draft brief for Q2 utility cargo collection featuring articulation pleats and ankle toggles.",
    deliverables: [{ type: "REEL", count: 1, durationNote: "30s" }],
    mentions: ["@trancastreet"],
    hashtags: ["#TrancaCargo", "#ad"],
    compensationType: "FIXED",
    payoutPerCreator: 2_200_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    targetUrl: "https://tranca.co/drop/cargo-drop",
    liveDurationDays: 5,
    draftTurnaroundDays: 5,
    slots: 4,
    status: "DRAFT",
    deadlineDaysFromNow: 35
  },
  {
    code: "CMP-2026-010",
    orgSlug: "tranca-streetwear",
    title: "Kinetix Recovery Protein Pack",
    productCategory: "Nutrition & Fitness",
    targetAudience: "Runners, lifters & active college communities",
    niches: ["Fitness", "Lifestyle"],
    coverImage: "/images/campaigns/fitness-cover.jpg",
    briefMarkdown:
      "Post-run shake preparation using the single-serve travel sachets + shaker. Highlight 24g whey isolate and zero bloating.",
    deliverables: [{ type: "SHORT", count: 1, durationNote: "30s" }],
    mentions: ["@kinetixfuel"],
    hashtags: ["#KinetixRecovery", "#ad"],
    compensationType: "BARTER_CASH",
    payoutPerCreator: 1_200_000,
    cpcRate: 0,
    maxBonusPerCreator: 0,
    barterDescription: "INR 4,500 Starter Whey Kit + Steel Shaker + Base Fee",
    targetUrl: "https://kinetixwear.in/recovery-pack",
    liveDurationDays: 3,
    draftTurnaroundDays: 4,
    slots: 5,
    status: "OPEN",
    deadlineDaysFromNow: 22
  }
];

async function upsertUser(params: {
  email: string;
  passwordHash: string;
  name: string;
  accountType: "BRAND" | "CREATOR";
  currentOrgId?: Types.ObjectId | null;
  onboardingComplete?: boolean;
  creatorProfile?: unknown;
}) {
  const normalizedEmail = params.email.toLowerCase();
  return UserModel.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: {
        email: normalizedEmail,
        passwordHash: params.passwordHash,
        name: params.name,
        accountType: params.accountType,
        currentOrgId: params.currentOrgId ?? null,
        onboardingComplete: params.onboardingComplete ?? true,
        ...(params.creatorProfile ? { creatorProfile: params.creatorProfile } : {})
      }
    },
    { upsert: true, new: true }
  );
}

/**
 * Populates deterministic, idempotent showcase/demo records aligned with `BACKEND_PRD.md` Step 10.1.
 * Safe to invoke repeatedly without throwing E11000 duplicate-key errors.
 */
export async function runSeed(): Promise<SeedSummary> {
  const passwordHash = await hashPassword(SEED_DEMO_PASSWORD);
  const now = new Date();
  const dayMs = 86_400_000;

  // 1. Brand users + 2 Organizations
  const [ownerDemo, ownerArun, mgrDemo, finDemo, ownerTranca, mgrTranca] = await Promise.all([
    upsertUser({
      email: "owner@demo.com",
      passwordHash,
      name: "Arun Mehta",
      accountType: "BRAND"
    }),
    upsertUser({
      email: "arun@skincare.co",
      passwordHash,
      name: "Arun Mehta",
      accountType: "BRAND"
    }),
    upsertUser({
      email: "mgr@demo.com",
      passwordHash,
      name: "Rhea Nair",
      accountType: "BRAND"
    }),
    upsertUser({
      email: "fin@demo.com",
      passwordHash,
      name: "Vikram Joshi",
      accountType: "BRAND"
    }),
    upsertUser({
      email: "brand2@demo.com",
      passwordHash,
      name: "Kabir Verma",
      accountType: "BRAND"
    }),
    upsertUser({
      email: "neha@tranca.co",
      passwordHash,
      name: "Neha Kapoor",
      accountType: "BRAND"
    })
  ]);

  const skincareOrg = await OrganizationModel.findOneAndUpdate(
    { slug: "skincare-co" },
    {
      $set: {
        name: "SkinCare Co.",
        slug: "skincare-co",
        planTier: "PRO",
        productCategory: "D2C Skincare",
        verified: true,
        members: [
          { userId: ownerDemo._id, role: "OWNER" as OrgRole, joinedAt: new Date(now.getTime() - 60 * dayMs) },
          { userId: ownerArun._id, role: "OWNER" as OrgRole, joinedAt: new Date(now.getTime() - 60 * dayMs) },
          { userId: mgrDemo._id, role: "CAMPAIGN_MANAGER" as OrgRole, joinedAt: new Date(now.getTime() - 45 * dayMs) },
          { userId: finDemo._id, role: "FINANCE_REVIEWER" as OrgRole, joinedAt: new Date(now.getTime() - 30 * dayMs) }
        ]
      },
      $setOnInsert: { walletBalance: 60_000_000, lockedBalance: 0 }
    },
    { upsert: true, new: true }
  );

  const trancaOrg = await OrganizationModel.findOneAndUpdate(
    { slug: "tranca-streetwear" },
    {
      $set: {
        name: "Tranca Streetwear",
        slug: "tranca-streetwear",
        planTier: "PRO",
        productCategory: "Streetwear & Apparel",
        verified: true,
        members: [
          { userId: ownerTranca._id, role: "OWNER" as OrgRole, joinedAt: new Date(now.getTime() - 45 * dayMs) },
          { userId: mgrTranca._id, role: "CAMPAIGN_MANAGER" as OrgRole, joinedAt: new Date(now.getTime() - 30 * dayMs) }
        ]
      },
      $setOnInsert: { walletBalance: 35_000_000, lockedBalance: 0 }
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    UserModel.updateMany(
      { _id: { $in: [ownerDemo._id, ownerArun._id, mgrDemo._id, finDemo._id] } },
      { $set: { currentOrgId: skincareOrg._id } }
    ),
    UserModel.updateMany(
      { _id: { $in: [ownerTranca._id, mgrTranca._id] } },
      { $set: { currentOrgId: trancaOrg._id } }
    )
  ]);

  const orgMap = {
    "skincare-co": skincareOrg,
    "tranca-streetwear": trancaOrg
  } as const;

  // 2. Seed 20 Creators
  const creatorsByEmail = new Map<string, Awaited<ReturnType<typeof upsertUser>>>();
  for (const spec of CREATOR_SPECS) {
    const user = await upsertUser({
      email: spec.email,
      passwordHash,
      name: spec.name,
      accountType: "CREATOR",
      currentOrgId: null,
      onboardingComplete: true,
      creatorProfile: {
        displayName: spec.displayName,
        tagline: spec.tagline,
        bio: spec.bio,
        niches: spec.niches,
        handles: [
          {
            platform: spec.platform,
            handle: spec.handle,
            url:
              spec.platform === "YOUTUBE"
                ? `https://youtube.com/${spec.handle}`
                : `https://instagram.com/${spec.handle.replace(/^@/, "")}`,
            followers: spec.followers,
            engagementRate: spec.engagementRate,
            verified: true
          }
        ],
        audience: {
          topCities: spec.topCities,
          ageSplit: spec.ageSplit,
          genderSplit: spec.genderSplit
        },
        portfolio: [
          {
            title: `${spec.niches[0] ?? "Creator"} Launch Short`,
            platform: spec.platform,
            views: `${Math.round((spec.followers * 1.4) / 1000)}K views`,
            ctrLabel: "4.6% CTR",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
          },
          {
            title: "Morning Product Walkthrough",
            platform: spec.platform,
            views: `${Math.round((spec.followers * 0.9) / 1000)}K views`,
            ctrLabel: "3.8% CTR",
            videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
          }
        ],
        reliabilityScore: spec.reliabilityScore,
        stats: {
          completed: spec.completed,
          breached: spec.breached,
          onTimeDrafts: Math.max(1, spec.completed - spec.breached),
          totalDrafts: Math.max(1, spec.completed)
        },
        payoutDetails: {
          method: "UPI",
          upiId: spec.upiId,
          panMasked: spec.panMasked
        }
      }
    });
    creatorsByEmail.set(spec.email, user);
  }

  // 3. Seed 10 Market Campaigns
  const campaignsByCode = new Map<string, CampaignDocument>();
  for (const spec of CAMPAIGN_SPECS) {
    const org = orgMap[spec.orgSlug];
    const perSlotMax = spec.payoutPerCreator + spec.maxBonusPerCreator;
    const budgetTotal = perSlotMax * spec.slots;
    const campaign = await CampaignModel.findOneAndUpdate(
      { code: spec.code },
      {
        $set: {
          orgId: org._id,
          code: spec.code,
          title: spec.title,
          productCategory: spec.productCategory,
          targetAudience: spec.targetAudience,
          niches: spec.niches,
          coverImage: spec.coverImage,
          briefMarkdown: spec.briefMarkdown,
          deliverables: spec.deliverables,
          requiredTags: {
            mentions: spec.mentions,
            hashtags: spec.hashtags
          },
          compensationType: spec.compensationType,
          payoutPerCreator: spec.payoutPerCreator,
          cpcRate: spec.cpcRate,
          maxBonusPerCreator: spec.maxBonusPerCreator,
          ...(spec.barterDescription ? { barterDescription: spec.barterDescription } : {}),
          targetUrl: spec.targetUrl,
          liveDurationDays: spec.liveDurationDays,
          draftTurnaroundDays: spec.draftTurnaroundDays,
          applicationDeadline: new Date(now.getTime() + spec.deadlineDaysFromNow * dayMs),
          slots: spec.slots,
          budgetTotal,
          conversionKey: `seed-conv-key-${spec.code.toLowerCase()}`,
          status: spec.status
        }
      },
      { upsert: true, new: true }
    );
    campaignsByCode.set(spec.code, campaign);
  }

  // 4. Demo Live Posts
  const demoPostsData = [
    {
      postId: "vrv-demo-glow-1",
      title: "Glow Hydration Serum 3-Drop Morning Routine",
      caption: "Daily hydration barrier step with @skincareco #GlowSerum #ad",
      privacyStatus: "public" as const,
      deleted: false
    },
    {
      postId: "vrv-demo-volt-1",
      title: "HyperVolt Energy Crunch Pre-Session Snap",
      caption: "Clean morning fuel with @hypervoltnutrition #HyperVolt #ad",
      privacyStatus: "public" as const,
      deleted: false
    },
    {
      postId: "vrv-demo-pooja-settled",
      title: "Dewy Mist Refresh Over SPF",
      caption: "Honest barrier spray review @skincareco #GlowMist #ad",
      privacyStatus: "public" as const,
      deleted: false
    },
    {
      postId: "vrv-demo-breach-dev",
      title: "Glow Serum Night Routine",
      caption: "Evening serum check @skincareco #GlowSerum #ad",
      privacyStatus: "public" as const,
      deleted: true,
      deletedAt: new Date(now.getTime() - dayMs)
    }
  ];

  for (const post of demoPostsData) {
    await DemoPostModel.findOneAndUpdate(
      { postId: post.postId },
      { $set: post },
      { upsert: true, new: true }
    );
  }

  // 5. Collaborations covering ALL 10 states (`APPLIED` -> `RELEASED`)
  const aarchi = creatorsByEmail.get("creator@demo.com")!;
  const aarchiShowcase = creatorsByEmail.get("aarchi@creators.in")!;
  const pooja = creatorsByEmail.get("pooja@creators.in")!;
  const rohan = creatorsByEmail.get("rohan@creators.in")!;
  const meera = creatorsByEmail.get("meera@creators.in")!;
  const dev = creatorsByEmail.get("dev@creators.in")!;
  const ananya = creatorsByEmail.get("ananya@creators.in")!;
  const kabirC = creatorsByEmail.get("kabir.c@creators.in")!;
  const zoya = creatorsByEmail.get("zoya@creators.in")!;
  const naina = creatorsByEmail.get("naina@creators.in")!;
  const sanya = creatorsByEmail.get("sanya@creators.in")!;

  const sampleVideoUrl =
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";

  interface SeedCollabInput {
    campaignCode: string;
    creator: Awaited<ReturnType<typeof upsertUser>>;
    status: CollaborationStatus;
    pitch: string;
    escrowLocked: number;
    trackingSlug?: string;
    verifiedClicks: number;
    conversions: number;
    daysVerified: number;
    contractedDays: number;
    livePostUrl?: string;
    livePlatform?: "YOUTUBE" | "INSTAGRAM" | "DEMO";
    drafts?: unknown[];
    verificationLogs?: unknown[];
    breach?: { reason: string | null; at: Date | null; resolution: "REFUNDED" | "RELEASED" | null };
    invoiceNumber?: string;
    invoiceStatus?: "LOCKED" | "UNLOCKED" | "PAID" | "VOID";
  }

  const collabSpecs: SeedCollabInput[] = [
    // Aarchi Deal 1: LIVE_MONITORING (Day 2/3, 1535 verified clicks, CPC cap)
    {
      campaignCode: "CMP-2026-001",
      creator: aarchi,
      status: "LIVE_MONITORING",
      pitch: "Morning humidity serum routine for urban Mumbai skincare buyers with pinned UTM link.",
      escrowLocked: 2_100_000,
      trackingSlug: "aarchi-glow26",
      verifiedClicks: 1535,
      conversions: 28,
      daysVerified: 2,
      contractedDays: 3,
      livePostUrl: "/demo-post/vrv-demo-glow-1",
      livePlatform: "DEMO",
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-aarchi-glow-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 44,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 4 * dayMs),
          decision: "APPROVED",
          decidedAt: new Date(now.getTime() - 3 * dayMs),
          decidedBy: ownerDemo._id,
          comments: []
        }
      ],
      verificationLogs: [
        {
          checkedAt: new Date(now.getTime() - 2 * dayMs),
          dayNumber: 1,
          outcome: "OK",
          captionMatched: true,
          httpStatus: 200,
          detail: "HTTP 200 · public · caption includes @skincareco, #GlowSerum, #ad"
        },
        {
          checkedAt: new Date(now.getTime() - 1 * dayMs),
          dayNumber: 2,
          outcome: "OK",
          captionMatched: true,
          httpStatus: 200,
          detail: "HTTP 200 · public · Day 2 audit passed cleanly"
        }
      ],
      invoiceNumber: "CF-2026-0002",
      invoiceStatus: "LOCKED"
    },
    // Aarchi Deal 2: CHANGES_REQUESTED on Tranca Heavyweight Hoodie with 2 unresolved frame pins
    {
      campaignCode: "CMP-2026-002",
      creator: aarchi,
      status: "CHANGES_REQUESTED",
      pitch: "Natural-light varsity layering reel highlighting heavy brushed fleece & #StreetwearDrop.",
      escrowLocked: 2_000_000,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 5,
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-aarchi-hoodie-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 45,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 3 * dayMs),
          decision: "CHANGES_REQUESTED",
          decidedAt: new Date(now.getTime() - 2 * dayMs),
          decidedBy: ownerTranca._id,
          comments: []
        },
        {
          version: 2,
          rawKey: "drafts/seed-aarchi-hoodie-v2.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 45,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 1 * dayMs),
          decision: "CHANGES_REQUESTED",
          decidedAt: new Date(now.getTime() - 12 * 3600_000),
          decidedBy: ownerTranca._id,
          comments: [
            {
              timestampSec: 14.02,
              authorId: ownerTranca._id,
              authorName: "Kabir Verma (Brand Owner)",
              authorRole: "OWNER",
              text: "Make the embroidered Tranca chest logo clearly visible in frame.",
              resolved: false,
              createdAt: new Date(now.getTime() - 12 * 3600_000)
            },
            {
              timestampSec: 26.15,
              authorId: mgrTranca._id,
              authorName: "Neha Kapoor (Reviewer)",
              authorRole: "CAMPAIGN_MANAGER",
              text: "Keep the mandatory #ad disclosure banner readable for at least 3 seconds.",
              resolved: false,
              createdAt: new Date(now.getTime() - 11 * 3600_000)
            }
          ]
        }
      ],
      verificationLogs: [],
      invoiceNumber: "CF-2026-0005",
      invoiceStatus: "LOCKED"
    },
    // Aarchi Deal 3: APPROVED_TO_POST (Ready to generate/use link & publish live post)
    {
      campaignCode: "CMP-2026-003",
      creator: aarchi,
      status: "APPROVED_TO_POST",
      pitch: "Dewy mist over sunblock daylight test showing fine mist dispersion.",
      escrowLocked: 2_000_000,
      trackingSlug: "aarchi-mist26",
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 3,
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-aarchi-mist-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 39,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 2 * dayMs),
          decision: "APPROVED",
          decidedAt: new Date(now.getTime() - dayMs),
          decidedBy: ownerDemo._id,
          comments: []
        }
      ],
      verificationLogs: [],
      invoiceNumber: "CF-2026-0006",
      invoiceStatus: "LOCKED"
    },
    // Aarchi Deal 4: COMPLETED with UNLOCKED invoice ready for immediate withdrawal + PDF
    {
      campaignCode: "CMP-2026-004",
      creator: aarchi,
      status: "COMPLETED",
      pitch: "Pre-workout snap texture & hydration pairing with crisp gym lighting.",
      escrowLocked: 6_000_000,
      trackingSlug: "aarchi-volt26",
      verifiedClicks: 3357,
      conversions: 42,
      daysVerified: 3,
      contractedDays: 3,
      livePostUrl: "/demo-post/vrv-demo-volt-1",
      livePlatform: "DEMO",
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-aarchi-volt-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 36,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 6 * dayMs),
          decision: "APPROVED",
          decidedAt: new Date(now.getTime() - 5 * dayMs),
          decidedBy: ownerDemo._id,
          comments: []
        }
      ],
      verificationLogs: [1, 2, 3].map((d) => ({
        checkedAt: new Date(now.getTime() - (4 - d) * dayMs),
        dayNumber: d,
        outcome: "OK" as const,
        captionMatched: true,
        httpStatus: 200,
        detail: `Day ${d} passed: public post verified with @hypervoltnutrition #HyperVolt #ad`
      })),
      invoiceNumber: "CF-2026-0001",
      invoiceStatus: "UNLOCKED"
    },
    // Aarchi Deal 5: DRAFT_SUBMITTED ready for Brand Review Studio
    {
      campaignCode: "CMP-2026-007",
      creator: aarchi,
      status: "DRAFT_SUBMITTED",
      pitch: "Ceramide texture comparison on damp skin for monsoon barrier repair.",
      escrowLocked: 1_600_000,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 4,
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-aarchi-barrier-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 41,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 4 * 3600_000),
          decision: "PENDING",
          comments: []
        }
      ],
      verificationLogs: [],
      invoiceNumber: "CF-2026-0007",
      invoiceStatus: "LOCKED"
    },
    // Showcase alias account (`aarchi@creators.in`): ACCEPTED (awaiting Draft v1 upload)
    {
      campaignCode: "CMP-2026-005",
      creator: aarchiShowcase,
      status: "ACCEPTED",
      pitch: "Iced oat cold brew morning pour while editing Shorts at desk.",
      escrowLocked: 2_500_000,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 4,
      drafts: [],
      verificationLogs: [],
      invoiceNumber: "CF-2026-0008",
      invoiceStatus: "LOCKED"
    },
    // Pooja: RELEASED (PAID invoice CF-2026-0003)
    {
      campaignCode: "CMP-2026-003",
      creator: pooja,
      status: "RELEASED",
      pitch: "Dermat-inspired barrier mist tutorial driving link clicks in pinned comment.",
      escrowLocked: 2_000_000,
      trackingSlug: "pooja-mist26",
      verifiedClicks: 920,
      conversions: 15,
      daysVerified: 3,
      contractedDays: 3,
      livePostUrl: "/demo-post/vrv-demo-pooja-settled",
      livePlatform: "DEMO",
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-pooja-mist-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 38,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 10 * dayMs),
          decision: "APPROVED",
          decidedAt: new Date(now.getTime() - 9 * dayMs),
          decidedBy: ownerDemo._id,
          comments: []
        }
      ],
      verificationLogs: [1, 2, 3].map((d) => ({
        checkedAt: new Date(now.getTime() - (8 - d) * dayMs),
        dayNumber: d,
        outcome: "OK" as const,
        captionMatched: true,
        httpStatus: 200,
        detail: `Day ${d} passed: 200 OK`
      })),
      invoiceNumber: "CF-2026-0003",
      invoiceStatus: "PAID"
    },
    // Dev Malhotra: BREACHED on Glow Hydration Serum (unresolved -> Brand Wallet Resolve Card)
    {
      campaignCode: "CMP-2026-001",
      creator: dev,
      status: "BREACHED",
      pitch: "Evening serum step post gym.",
      escrowLocked: 2_100_000,
      trackingSlug: "dev-glow26",
      verifiedClicks: 45,
      conversions: 0,
      daysVerified: 1,
      contractedDays: 3,
      livePostUrl: "/demo-post/vrv-demo-breach-dev",
      livePlatform: "DEMO",
      drafts: [
        {
          version: 1,
          rawKey: "drafts/seed-dev-glow-v1.mp4",
          previewUrl: sampleVideoUrl,
          durationSec: 42,
          fps: 30,
          processingStatus: "READY",
          uploadedAt: new Date(now.getTime() - 5 * dayMs),
          decision: "APPROVED",
          decidedAt: new Date(now.getTime() - 4 * dayMs),
          decidedBy: ownerDemo._id,
          comments: []
        }
      ],
      verificationLogs: [
        {
          checkedAt: new Date(now.getTime() - 2 * dayMs),
          dayNumber: 1,
          outcome: "OK",
          captionMatched: true,
          httpStatus: 200,
          detail: "Day 1 passed: 200 OK"
        },
        {
          checkedAt: new Date(now.getTime() - dayMs),
          dayNumber: 2,
          outcome: "DELETED",
          captionMatched: false,
          httpStatus: 404,
          detail: "Confirmed DELETED: demo post returned HTTP 404 on Day 2 watchdog audit"
        }
      ],
      breach: {
        reason: "Live post removed (HTTP 404 DELETED) during Day 2 of 3 contracted days",
        at: new Date(now.getTime() - dayMs),
        resolution: null
      },
      invoiceNumber: "CF-2026-0004",
      invoiceStatus: "LOCKED"
    },
    // Pending APPLIED applicants for Brand Screening Drawer
    {
      campaignCode: "CMP-2026-003",
      creator: ananya,
      status: "APPLIED",
      pitch: "Humid Chennai SPF + ceramide mist top-up Reel with 5.4% ER.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 3
    },
    {
      campaignCode: "CMP-2026-003",
      creator: zoya,
      status: "APPLIED",
      pitch: "Clean-ingredient spray dispersion breakdown with skin hydration readings.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 3
    },
    {
      campaignCode: "CMP-2026-005",
      creator: rohan,
      status: "APPLIED",
      pitch: "4K desk pour macro shots of Kopi Craft concentrate over ice.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 4
    },
    {
      campaignCode: "CMP-2026-006",
      creator: kabirC,
      status: "APPLIED",
      pitch: "Binaural mic vs Krono Studio ANC isolation test in Mumbai cafe.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 5
    },
    // REJECTED historical example
    {
      campaignCode: "CMP-2026-002",
      creator: naina,
      status: "REJECTED",
      pitch: "Workout recovery lookbook clip.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 5
    },
    // ACCEPTED on Tranca for Sanya
    {
      campaignCode: "CMP-2026-002",
      creator: sanya,
      status: "ACCEPTED",
      pitch: "Three ways to style Tranca heavyweight hoodie in Delhi evenings.",
      escrowLocked: 2_000_000,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 5,
      invoiceNumber: "CF-2026-0009",
      invoiceStatus: "LOCKED"
    },
    // APPLIED from Meera on Kinetix
    {
      campaignCode: "CMP-2026-010",
      creator: meera,
      status: "APPLIED",
      pitch: "Post-lifting shaker mix test + clean gut-friendly recovery review.",
      escrowLocked: 0,
      verifiedClicks: 0,
      conversions: 0,
      daysVerified: 0,
      contractedDays: 3
    }
  ];

  const lockedPerOrg = new Map<string, number>();
  const committedPerCampaign = new Map<string, number>();
  const slotsFilledPerCampaign = new Map<string, number>();
  const applicantsPerCampaign = new Map<string, number>();
  let invoiceCount = 0;

  for (const spec of collabSpecs) {
    const campaign = campaignsByCode.get(spec.campaignCode)!;
    const isCommitted = spec.status !== "APPLIED" && spec.status !== "REJECTED";
    const orgIdStr = campaign.orgId.toString();

    applicantsPerCampaign.set(spec.campaignCode, (applicantsPerCampaign.get(spec.campaignCode) ?? 0) + 1);
    if (isCommitted) {
      slotsFilledPerCampaign.set(spec.campaignCode, (slotsFilledPerCampaign.get(spec.campaignCode) ?? 0) + 1);
      committedPerCampaign.set(
        spec.campaignCode,
        (committedPerCampaign.get(spec.campaignCode) ?? 0) + spec.escrowLocked
      );
    }

    const collab = await CollaborationModel.findOneAndUpdate(
      { campaignId: campaign._id, creatorId: spec.creator._id },
      {
        $set: {
          campaignId: campaign._id,
          creatorId: spec.creator._id,
          orgId: campaign.orgId,
          pitch: spec.pitch,
          selectedPlatform:
            spec.creator.creatorProfile?.handles[0]?.platform ?? "YOUTUBE",
          contentFormat: campaign.deliverables[0]?.type ?? "SHORT",
          proposedTurnaroundDays: campaign.draftTurnaroundDays,
          publishWindow: "Within 48h of approval",
          shippingPreference: "NEED_PRODUCT",
          ratePreference: "ACCEPT_OFFER",
          usageRightsAccepted: true,
          complianceConfirmed: true,
          status: spec.status,
          acceptedAt: isCommitted ? new Date(now.getTime() - 7 * dayMs) : null,
          draftDueAt: isCommitted ? new Date(now.getTime() + 2 * dayMs) : null,
          escrowLocked: spec.escrowLocked,
          drafts: spec.drafts ?? [],
          ...(spec.trackingSlug ? { trackingSlug: spec.trackingSlug } : {}),
          verifiedClicks: spec.verifiedClicks,
          conversions: spec.conversions,
          ...(spec.livePostUrl ? { livePostUrl: spec.livePostUrl } : {}),
          ...(spec.livePlatform ? { livePlatform: spec.livePlatform } : {}),
          monitoringStartedAt:
            spec.status === "LIVE_MONITORING" ||
            spec.status === "COMPLETED" ||
            spec.status === "RELEASED" ||
            spec.status === "BREACHED"
              ? new Date(now.getTime() - 3 * dayMs)
              : null,
          contractedDays: spec.contractedDays,
          daysVerified: spec.daysVerified,
          nextCheckAt:
            spec.status === "LIVE_MONITORING" ? new Date(now.getTime() + 4 * 3600_000) : null,
          verificationLogs: spec.verificationLogs ?? [],
          breach: spec.breach ?? { reason: null, at: null, resolution: null },
          auditTrail: [
            {
              at: new Date(now.getTime() - 8 * dayMs),
              fromStatus: null,
              toStatus: "APPLIED",
              actorId: spec.creator._id,
              detail: "Creator submitted campaign application"
            },
            ...(spec.status !== "APPLIED"
              ? [
                  {
                    at: new Date(now.getTime() - dayMs),
                    fromStatus: "APPLIED" as const,
                    toStatus: spec.status,
                    actorId: ownerDemo._id,
                    detail: `Seeded collaboration state: ${spec.status}`
                  }
                ]
              : [])
          ]
        }
      },
      { upsert: true, new: true }
    );

    if (spec.invoiceNumber && spec.invoiceStatus) {
      invoiceCount += 1;
      const math = calculateSettlementMath({
        baseAmountPaise: campaign.payoutPerCreator,
        cpcRatePaise: campaign.cpcRate,
        maxBonusPaise: campaign.maxBonusPerCreator,
        verifiedClicks: spec.verifiedClicks,
        escrowLockedPaise: spec.escrowLocked,
        tdsRate: 0.1
      });
      await InvoiceModel.findOneAndUpdate(
        { number: spec.invoiceNumber },
        {
          $set: {
            collaborationId: collab._id,
            orgId: campaign.orgId,
            creatorId: spec.creator._id,
            number: spec.invoiceNumber,
            baseAmount: math.baseAmountPaise,
            clickBonusAmount: math.clickBonusPaise,
            totalAmount: math.grossTotalPaise,
            tdsRate: math.tdsRate,
            tdsAmount: math.tdsAmountPaise,
            netAmount: math.netPayablePaise,
            status: spec.invoiceStatus,
            paidAt: spec.invoiceStatus === "PAID" ? new Date(now.getTime() - 2 * dayMs) : null,
            auditLog: [
              {
                at: new Date(now.getTime() - 5 * dayMs),
                event: "SEEDED_INVOICE",
                detail: `Escrow ${spec.escrowLocked}p · Status ${spec.invoiceStatus}`
              }
            ]
          }
        },
        { upsert: true, new: true }
      );

      if (spec.invoiceStatus === "LOCKED") {
        lockedPerOrg.set(orgIdStr, (lockedPerOrg.get(orgIdStr) ?? 0) + spec.escrowLocked);
      }
    }

    // 6. Historical 14-day ClickEvent analytics for active clicked collaborations
    if (spec.trackingSlug && spec.verifiedClicks > 0) {
      const clickOps = [];
      for (let d = 13; d >= 0; d -= 1) {
        for (let k = 0; k < 6; k += 1) {
          const visitorHash = `seed-${spec.trackingSlug}-d${d}-k${k}`;
          clickOps.push({
            updateOne: {
              filter: { collaborationId: collab._id, visitorHash },
              update: {
                $setOnInsert: {
                  collaborationId: collab._id,
                  campaignId: campaign._id,
                  slug: spec.trackingSlug,
                  ts: new Date(now.getTime() - d * dayMs + k * 600_000),
                  deviceType: k % 3 === 0 ? "desktop" : "mobile",
                  os: k % 2 === 0 ? "Android" : "iOS",
                  browser: k % 2 === 0 ? "Chrome" : "Safari",
                  referrer: "youtube.com",
                  visitorHash,
                  isUnique: true,
                  isBot: false
                }
              },
              upsert: true
            }
          });
        }
      }
      await ClickEventModel.bulkWrite(clickOps);
    }
  }

  // Sync campaign applicantCount / slotsFilled / budgetCommitted + Org locked/wallet balances
  for (const spec of CAMPAIGN_SPECS) {
    await CampaignModel.updateOne(
      { code: spec.code },
      {
        $set: {
          applicantCount: applicantsPerCampaign.get(spec.code) ?? 0,
          slotsFilled: slotsFilledPerCampaign.get(spec.code) ?? 0,
          budgetCommitted: committedPerCampaign.get(spec.code) ?? 0
        }
      }
    );
  }

  const skincareLocked = lockedPerOrg.get(skincareOrg._id.toString()) ?? 0;
  const trancaLocked = lockedPerOrg.get(trancaOrg._id.toString()) ?? 0;

  await Promise.all([
    OrganizationModel.updateOne(
      { _id: skincareOrg._id },
      { $set: { walletBalance: 60_000_000, lockedBalance: skincareLocked } }
    ),
    OrganizationModel.updateOne(
      { _id: trancaOrg._id },
      { $set: { walletBalance: 35_000_000, lockedBalance: trancaLocked } }
    )
  ]);

  // 7. Idempotent Wallet Transactions
  const walletTxs = [
    {
      reference: "SEED-TX-SKINCARE-DEP-01",
      orgId: skincareOrg._id,
      type: "DEPOSIT" as const,
      amount: 60_000_000,
      balanceAfter: 60_000_000,
      description: "Initial escrow treasury top-up via Razorpay Demo",
      createdAt: new Date(now.getTime() - 20 * dayMs)
    },
    {
      reference: "SEED-TX-SKINCARE-LOCK-01",
      orgId: skincareOrg._id,
      type: "ESCROW_LOCK" as const,
      amount: 2_100_000,
      balanceAfter: 60_000_000,
      description: "Locked escrow for Aarchi Bhabhor · Glow Hydration Serum",
      createdAt: new Date(now.getTime() - 7 * dayMs)
    },
    {
      reference: "SEED-TX-SKINCARE-PAYOUT-01",
      orgId: skincareOrg._id,
      type: "PAYOUT" as const,
      amount: -1_730_000,
      balanceAfter: 60_000_000,
      description: "Pooja Sharma settled invoice CF-2026-0003 (incl. Sec 194J TDS)",
      createdAt: new Date(now.getTime() - 2 * dayMs)
    },
    {
      reference: "SEED-TX-TRANCA-DEP-01",
      orgId: trancaOrg._id,
      type: "DEPOSIT" as const,
      amount: 35_000_000,
      balanceAfter: 35_000_000,
      description: "Tranca treasury initial escrow deposit",
      createdAt: new Date(now.getTime() - 18 * dayMs)
    },
    {
      reference: "SEED-TX-TRANCA-LOCK-01",
      orgId: trancaOrg._id,
      type: "ESCROW_LOCK" as const,
      amount: 2_000_000,
      balanceAfter: 35_000_000,
      description: "Locked escrow for Aarchi Bhabhor · Tranca Heavyweight Hoodie",
      createdAt: new Date(now.getTime() - 6 * dayMs)
    }
  ];

  for (const tx of walletTxs) {
    await WalletTransactionModel.findOneAndUpdate(
      { reference: tx.reference },
      { $set: tx },
      { upsert: true, new: true }
    );
  }

  // 8. Seed Compact Notifications for Creator & Brand Owners
  const seedNotifications: Array<{
    userId: Types.ObjectId;
    orgId?: Types.ObjectId | null;
    type: NotificationType;
    title: string;
    body: string;
    actionLabel: string;
    link: string;
    readAt: Date | null;
  }> = [
    {
      userId: aarchi._id,
      orgId: trancaOrg._id,
      type: "revision",
      title: "2 Frame Pins Added · Tranca Hoodie",
      body: "Upload Draft v3 after addressing pins @00:14.02 and @00:26.15.",
      actionLabel: "Open Studio",
      link: "/creator/collaborations",
      readAt: null
    },
    {
      userId: aarchi._id,
      orgId: skincareOrg._id,
      type: "verify",
      title: "Day 02 Audit Passed · Glow Hydration Serum",
      body: "YouTube/Demo post verified public with #ad. 1 verification check left.",
      actionLabel: "Open Studio",
      link: "/creator/collaborations",
      readAt: null
    },
    {
      userId: aarchi._id,
      orgId: skincareOrg._id,
      type: "payout",
      title: "Escrow Unlocked · CF-2026-0001",
      body: "INR 54,000 net is ready for instant UPI withdrawal after 10% TDS.",
      actionLabel: "Withdraw",
      link: "/creator/earnings",
      readAt: null
    },
    {
      userId: ownerDemo._id,
      orgId: skincareOrg._id,
      type: "breach",
      title: "Post Breach Detected · Dev Malhotra",
      body: "Day 2 live audit returned 404 DELETED on Glow Hydration Serum.",
      actionLabel: "Resolve Escrow",
      link: "/brand/wallet",
      readAt: null
    },
    {
      userId: ownerDemo._id,
      orgId: skincareOrg._id,
      type: "draft",
      title: "Draft v1 Ready · Aurelia Ceramide Cream",
      body: "Aarchi Bhabhor uploaded transcoded Draft v1 for frame review.",
      actionLabel: "Review Draft",
      link: "/brand/campaigns",
      readAt: null
    }
  ];

  for (const notif of seedNotifications) {
    await NotificationModel.findOneAndUpdate(
      { userId: notif.userId, title: notif.title, link: notif.link },
      { $setOnInsert: notif },
      { upsert: true, new: true }
    );
  }

  // 9. Sample Team Invite (`verve-demo-invite-2026`)
  await InviteModel.findOneAndUpdate(
    { tokenHash: hashToken("verve-demo-invite-2026") },
    {
      $set: {
        orgId: skincareOrg._id,
        email: "new.manager@skincare.co",
        role: "CAMPAIGN_MANAGER" as OrgRole,
        tokenHash: hashToken("verve-demo-invite-2026"),
        expiresAt: new Date(now.getTime() + 7 * dayMs),
        acceptedAt: null,
        invitedBy: ownerDemo._id
      }
    },
    { upsert: true, new: true }
  );

  const clickEvents = await ClickEventModel.countDocuments({
    visitorHash: { $regex: /^seed-/ }
  });

  return {
    organizations: 2,
    brands: 6,
    creators: CREATOR_SPECS.length,
    campaigns: CAMPAIGN_SPECS.length,
    collaborations: collabSpecs.length,
    invoices: invoiceCount,
    walletTransactions: walletTxs.length,
    clickEvents,
    notifications: seedNotifications.length,
    demoPosts: demoPostsData.length,
    invites: 1
  };
}

async function main() {
  dotenv.config({ path: path.resolve(process.cwd(), ".env") });
  dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
  const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/verve";
  await connectMongo(mongoUri);
  try {
    const summary = await runSeed();
    console.log("Verve seed complete:", JSON.stringify(summary));
  } finally {
    await disconnectMongo();
  }
}

const entryArg = process.argv[1] ?? "";
const isEntrypoint =
  path.basename(entryArg) === "seed.ts" || path.basename(entryArg) === "seed.js";

if (isEntrypoint) {
  main().catch((err) => {
    console.error("Verve seed failed:", err);
    process.exit(1);
  });
}
