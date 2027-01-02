import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { AdminSellersList } from "@/features/admin-sellers/components/admin-sellers-list";

export default function AdminSellersPage() {
  const t = useTranslations("navigation.workspace.links");
  return <><nav aria-label={t("sellerOffboarding")}><Link className="mb-4 inline-block underline" href="/admin/sellers/offboarding">{t("sellerOffboarding")}</Link></nav><AdminSellersList /></>;
}
