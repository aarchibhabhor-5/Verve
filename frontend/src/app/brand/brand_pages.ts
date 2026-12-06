/**
 * Central Brand Portal page integration & route registry.
 * Combines every Brand Portal module stored inside its respective folder.
 */
import BrandDashboardPage from "./dashboard/brand_dashboard";
import BrandCampaignsPage from "./campaigns/brand_campaign";
import BrandCampaignNewPage from "./campaigns/new/brand_campaign_new";
import BrandCampaignDetailPage from "./campaigns/[campaignId]/brand_campaign_detail";
import BrandCollabReviewPage from "./collaborations/[collabId]/review/brand_collab_review";
import BrandLoginPage from "./login/brand_login";
import BrandOpeningPage from "./opening/brand_opening";
import BrandTeamSettingsPage from "./settings/team/brand_team_settings";
import BrandWalletPage from "./wallet/brand_wallet";

export {
  BrandDashboardPage,
  BrandCampaignsPage,
  BrandCampaignNewPage,
  BrandCampaignDetailPage,
  BrandCollabReviewPage,
  BrandLoginPage,
  BrandOpeningPage,
  BrandTeamSettingsPage,
  BrandWalletPage
};

export interface BrandPageDefinition {
  key:
    | "dashboard"
    | "campaigns"
    | "campaigns_new"
    | "campaign_detail"
    | "collab_review"
    | "wallet"
    | "team_settings"
    | "login"
    | "opening";
  label: string;
  href: string;
  title: string;
  crumb: string;
  showInSidebar: boolean;
}

export const BRAND_PORTAL_PAGES: BrandPageDefinition[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/brand/dashboard",
    title: "Autonomous Escrow Dashboard",
    crumb: "Command Center",
    showInSidebar: true
  },
  {
    key: "campaigns",
    label: "Campaigns",
    href: "/brand/campaigns",
    title: "Campaign Portfolio",
    crumb: "Campaigns",
    showInSidebar: true
  },
  {
    key: "wallet",
    label: "Wallet & Escrow",
    href: "/brand/wallet",
    title: "Escrow Vault & Invoices",
    crumb: "Wallet & Invoices",
    showInSidebar: true
  },
  {
    key: "team_settings",
    label: "Team & Invites",
    href: "/brand/settings/team",
    title: "Organization & Access",
    crumb: "Team & Invites",
    showInSidebar: true
  },
  {
    key: "campaigns_new",
    label: "New Campaign",
    href: "/brand/campaigns/new",
    title: "Campaign Builder & Escrow",
    crumb: "New Campaign",
    showInSidebar: false
  },
  {
    key: "campaign_detail",
    label: "Campaign Detail",
    href: "/brand/campaigns/[campaignId]",
    title: "Campaign Command Center",
    crumb: "Campaign Detail",
    showInSidebar: false
  },
  {
    key: "collab_review",
    label: "Video Review Studio",
    href: "/brand/collaborations/[collabId]/review",
    title: "Frame-Accurate Review Studio",
    crumb: "Video Review",
    showInSidebar: false
  },
  {
    key: "login",
    label: "Brand Login",
    href: "/brand/login",
    title: "Brand Workspace Login",
    crumb: "Login",
    showInSidebar: false
  },
  {
    key: "opening",
    label: "Portal Opening",
    href: "/brand/opening",
    title: "Scale Creators With Certainty",
    crumb: "Opening",
    showInSidebar: false
  }
];

export const BRAND_PAGE_REGISTRY = {
  dashboard: BrandDashboardPage,
  campaigns: BrandCampaignsPage,
  campaigns_new: BrandCampaignNewPage,
  campaign_detail: BrandCampaignDetailPage,
  collab_review: BrandCollabReviewPage,
  wallet: BrandWalletPage,
  team_settings: BrandTeamSettingsPage,
  login: BrandLoginPage,
  opening: BrandOpeningPage
} as const;

export type BrandRouteMatch =
  | { Component: typeof BrandDashboardPage; props?: Record<string, never> }
  | { Component: typeof BrandCampaignsPage; props?: Record<string, never> }
  | { Component: typeof BrandCampaignNewPage; props?: Record<string, never> }
  | { Component: typeof BrandCampaignDetailPage; props: { campaignId: string } }
  | { Component: typeof BrandCollabReviewPage; props: { collabId: string } }
  | { Component: typeof BrandWalletPage; props?: Record<string, never> }
  | { Component: typeof BrandTeamSettingsPage; props?: Record<string, never> }
  | { Component: typeof BrandLoginPage; props?: Record<string, never> }
  | { Component: typeof BrandOpeningPage; props?: Record<string, never> };

export function resolveBrandRoute(slug?: string[]): BrandRouteMatch | null {
  const parts = slug ?? [];

  if (parts.length === 0 || (parts.length === 1 && parts[0] === "dashboard")) {
    return { Component: BrandDashboardPage };
  }
  if (parts.length === 1 && parts[0] === "login") {
    return { Component: BrandLoginPage };
  }
  if (parts.length === 1 && parts[0] === "opening") {
    return { Component: BrandOpeningPage };
  }
  if (parts.length === 1 && parts[0] === "campaigns") {
    return { Component: BrandCampaignsPage };
  }
  if (parts.length === 2 && parts[0] === "campaigns" && parts[1] === "new") {
    return { Component: BrandCampaignNewPage };
  }
  if (parts.length === 2 && parts[0] === "campaigns") {
    return { Component: BrandCampaignDetailPage, props: { campaignId: parts[1] } };
  }
  if (parts.length === 3 && parts[0] === "collaborations" && parts[2] === "review") {
    return { Component: BrandCollabReviewPage, props: { collabId: parts[1] } };
  }
  if (parts.length === 1 && parts[0] === "wallet") {
    return { Component: BrandWalletPage };
  }
  if (parts.length === 2 && parts[0] === "settings" && parts[1] === "team") {
    return { Component: BrandTeamSettingsPage };
  }

  return null;
}

export function getBrandHeaderMeta(path: string | null): { title: string; crumb: string } {
  if (!path || path === "/brand/dashboard") {
    return { title: "Autonomous Escrow Dashboard", crumb: "Command Center" };
  }
  if (path === "/brand/campaigns/new") {
    return { title: "Campaign Builder & Escrow", crumb: "New Campaign" };
  }
  if (path.startsWith("/brand/campaigns/")) {
    return { title: "Campaign Command Center", crumb: "Campaign Detail" };
  }
  if (path.startsWith("/brand/campaigns")) {
    return { title: "Campaign Portfolio", crumb: "Campaigns" };
  }
  if (path.includes("/review")) {
    return { title: "Frame-Accurate Review Studio", crumb: "Video Review" };
  }
  if (path.startsWith("/brand/wallet")) {
    return { title: "Escrow Vault & Invoices", crumb: "Wallet & Invoices" };
  }
  if (path.startsWith("/brand/settings/team")) {
    return { title: "Organization & Access", crumb: "Team & Invites" };
  }
  return { title: "Autonomous Escrow Dashboard", crumb: "Workspace" };
}
