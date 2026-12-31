export * from "./User.model";
export * from "./Organization.model";
export * from "./Invite.model";
export * from "./Campaign.model";
export * from "./Collaboration.model";
export * from "./Invoice.model";
export * from "./WalletTransaction.model";
export * from "./ClickEvent.model";
export * from "./Notification.model";
export * from "./ConversionEvent.model";
export * from "./DemoPost.model";

import { CampaignModel } from "./Campaign.model";
import { ClickEventModel } from "./ClickEvent.model";
import { CollaborationModel } from "./Collaboration.model";
import { ConversionEventModel } from "./ConversionEvent.model";
import { DemoPostModel } from "./DemoPost.model";
import { InviteModel } from "./Invite.model";
import { InvoiceModel } from "./Invoice.model";
import { NotificationModel } from "./Notification.model";
import { OrganizationModel } from "./Organization.model";
import { UserModel } from "./User.model";
import { WalletTransactionModel } from "./WalletTransaction.model";

const ALL_MODELS = [
  UserModel,
  OrganizationModel,
  InviteModel,
  CampaignModel,
  CollaborationModel,
  InvoiceModel,
  WalletTransactionModel,
  ClickEventModel,
  NotificationModel,
  ConversionEventModel,
  DemoPostModel
] as const;

/** Synchronizes all Mongoose collection indexes (useful for tests & startup migrations). */
export async function syncAllModelIndexes(): Promise<void> {
  await Promise.all(ALL_MODELS.map((model) => model.syncIndexes()));
}
