import type { ReactNode } from "react";

import { SellerOnlyRoute } from "@/features/auth/components/seller-only-route";

type SellerReturnsLayoutProps = {
  children: ReactNode;
};

export default function SellerReturnsLayout({
  children,
}: SellerReturnsLayoutProps) {
  return <SellerOnlyRoute>{children}</SellerOnlyRoute>;
}
