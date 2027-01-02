import type { ImageVariant } from "@/lib/media/responsive-image";
import type { AuthUser } from "@/features/auth/types";

export type SellerStatus = "pending" | "approved" | "rejected" | "suspended" | "offboarded";

export type Seller = {
  id: number;
  user: AuthUser;
  store_name: string;
  store_slug: string;
  logo: string | null;
  logo_variants?: ImageVariant[];
  banner: string | null;
  banner_variants?: ImageVariant[];
  description: string;
  status: SellerStatus;
  verified_at: string | null;
  business_phone: string;
  business_email: string;
  website: string;
  commission_rate: string;
  total_sales: string | null;
  total_orders: number;
  balance: string | null;
  applied_at: string;
  created_at: string;
};

export type SellerApplicationPayload = {
  store_name: string;
  description: string;
  business_phone: string;
  business_email: string;
  website: string;
  bank_info: {
    account_holder: string;
    iban: string;
  };
  documents: string[];
};

export type SellerApplicationResponse = {
  store_name: string;
  description: string;
  business_phone: string;
  business_email: string;
  website: string;
  bank_info: SellerApplicationPayload["bank_info"];
  documents: string[];
};

export type SellerStoreBankInfo = {
  account_holder?: string;
  iban?: string;
};

export type SellerStore = {
  logo: string | null;
  logo_variants?: ImageVariant[];
  banner: string | null;
  banner_variants?: ImageVariant[];
  description: string;
  business_phone: string;
  business_email: string;
  website: string;
  bank_info: SellerStoreBankInfo | null;
};

export type SellerStorePayload = {
  description: string;
  business_phone: string;
  business_email: string;
  website: string;
  bank_info: {
    account_holder: string;
    iban: string;
  };
};
