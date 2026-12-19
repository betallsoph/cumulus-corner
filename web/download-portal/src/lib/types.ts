/** Types from `shared-contracts/schemas/download.schema.json`. */

export type DownloadStatus = "processing" | "ready" | "locked" | "expired";

export type DownloadLang = "vi" | "en" | null;

export type DownloadFileKind = "print" | "photo" | "gif" | "video";

export interface DownloadFile {
  id: string;
  kind: DownloadFileKind;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  fileName: string;
}

export interface DownloadZip {
  url: string;
  bytes: number;
}

export interface DownloadUnlockOffer {
  amount: number;
  currency: "VND";
}

export interface DownloadSession {
  status: DownloadStatus;
  shotAt: string;
  expiresAt: string;
  boothNumber: number;
  lang: DownloadLang;
  files: DownloadFile[];
  zip: DownloadZip | null;
  unlock: DownloadUnlockOffer | null;
}

export interface UnlockPaymentBank {
  bankName: string;
  accountNumber: string;
  accountName: string;
  transferNote: string;
}

export interface UnlockPayment {
  paymentId: string;
  amount: number;
  qrImageUrl: string;
  bank: UnlockPaymentBank;
  expiresAt: string;
}

export type UnlockStatusValue = "pending" | "paid" | "expired";

export interface UnlockStatus {
  status: UnlockStatusValue;
}