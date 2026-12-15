/**
 * Central Creator Portal page registry & route resolver.
 */
import CreatorDashboardPage from "./dashboard/creator_dashboard";
import CreatorLoginPage from "./login/creator_login";
import CreatorNotificationsPage from "./notifications/creator_notifications";
import CreatorMarketplacePage from "./marketplace/creator_marketplace";
import CreatorCampaignDetailPage from "./campaigns/creator_campaign_detail";
import CreatorCollaborationStudioPage from "./collaborations/creator_collaboration_studio";
import CreatorEarningsPage from "./earnings/creator_earnings";
import CreatorProfilePage from "./profile/creator_profile";

export {
  CreatorDashboardPage,
  CreatorLoginPage,
  CreatorNotificationsPage,
  CreatorMarketplacePage,
  CreatorCampaignDetailPage,
  CreatorCollaborationStudioPage,
  CreatorEarningsPage,
  CreatorProfilePage
};

export interface CreatorPageDefinition {
  key:
    | "dashboard"
    | "login"
    | "notifications"
    | "marketplace"
    | "campaign_detail"
    | "collaboration"
    | "earnings"
    | "profile";
  label: string;
  href: string;
  title: string;
  crumb: string;
  showInSidebar: boolean;
}

export const CREATOR_PORTAL_PAGES: CreatorPageDefinition[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/creator/dashboard",
    title: "Creator Command Center",
    crumb: "Escrow Dashboard",
    showInSidebar: true
  },
  {
    key: "marketplace",
    label: "Find Campaigns",
    href: "/creator/marketplace",
    title: "Campaign Marketplace",
    crumb: "Marketplace",
    showInSidebar: true
  },
  {
    key: "earnings",
    label: "Earnings & TDS",
    href: "/creator/earnings",
    title: "Earnings & 10% TDS Receipts",
    crumb: "Earnings",
    showInSidebar: true
  },
  {
    key: "profile",
    label: "Media Kit & Profile",
    href: "/creator/profile",
    title: "Media Kit & Reliability",
    crumb: "Profile",
    showInSidebar: true
  },
  {
    key: "campaign_detail",
    label: "Campaign Brief",
    href: "/creator/campaigns/[campaignId]",
    title: "Campaign Brief & Apply",
    crumb: "Brief",
    showInSidebar: false
  },
  {
    key: "collaboration",
    label: "Submission Studio",
    href: "/creator/collaborations/[collabId]",
    title: "Draft Upload & Live Tracking",
    crumb: "Studio",
    showInSidebar: false
  },
  {
    key: "notifications",
    label: "Notification Feed",
    href: "/creator/notifications",
    title: "Notification Feed",
    crumb: "Notifications",
    showInSidebar: false
  }
];

export type CreatorRouteMatch =
  | {
      type: "component";
      Component:
        | typeof CreatorDashboardPage
        | typeof CreatorLoginPage
        | typeof CreatorNotificationsPage
        | typeof CreatorMarketplacePage
        | typeof CreatorCampaignDetailPage
        | typeof CreatorCollaborationStudioPage
        | typeof CreatorEarningsPage
        | typeof CreatorProfilePage;
    }
  | { type: "planned"; pageTitle: string; routePath: string };

export function resolveCreatorRoute(slug?: string[]): CreatorRouteMatch | null {
  const parts = slug ?? [];

  if (parts.length === 0 || (parts.length === 1 && parts[0] === "dashboard")) {
    return { type: "component", Component: CreatorDashboardPage };
  }
  if (parts.length === 1 && parts[0] === "login") {
    return { type: "component", Component: CreatorLoginPage };
  }
  if (parts.length === 1 && parts[0] === "notifications") {
    return { type: "component", Component: CreatorNotificationsPage };
  }
  if (parts.length === 1 && parts[0] === "marketplace") {
    return { type: "component", Component: CreatorMarketplacePage };
  }
  if (parts.length === 1 && parts[0] === "earnings") {
    return { type: "component", Component: CreatorEarningsPage };
  }
  if (parts.length === 1 && parts[0] === "profile") {
    return { type: "component", Component: CreatorProfilePage };
  }
  if (parts.length === 2 && parts[0] === "campaigns") {
    return { type: "component", Component: CreatorCampaignDetailPage };
  }
  if (parts.length === 2 && parts[0] === "collaborations") {
    return { type: "component", Component: CreatorCollaborationStudioPage };
  }

  return null;
}

export function getCreatorHeaderMeta(path: string | null): { title: string; crumb: string } {
  if (!path || path === "/creator" || path === "/creator/dashboard") {
    return { title: "Creator Command Center", crumb: "Escrow Dashboard" };
  }
  if (path.startsWith("/creator/marketplace")) {
    return { title: "Campaign Marketplace", crumb: "Marketplace" };
  }
  if (path.startsWith("/creator/campaigns/")) {
    return { title: "Campaign Brief & Apply", crumb: "Campaign Brief" };
  }
  if (path.startsWith("/creator/collaborations/")) {
    return { title: "Submission & Tracking Studio", crumb: "Collaboration Studio" };
  }
  if (path.startsWith("/creator/earnings")) {
    return { title: "Earnings & 10% TDS Receipts", crumb: "Earnings" };
  }
  if (path.startsWith("/creator/notifications")) {
    return { title: "Notification Feed", crumb: "Notifications" };
  }
  if (path.startsWith("/creator/profile")) {
    return { title: "Media Kit & Reliability", crumb: "Profile" };
  }
  return { title: "Creator Command Center", crumb: "Workspace" };
}
