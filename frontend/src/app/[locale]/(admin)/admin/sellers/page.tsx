import { Link } from "@/i18n/navigation";
import { AdminSellersList } from "@/features/admin-sellers/components/admin-sellers-list";

export default function AdminSellersPage() {
  return <><Link className="mb-4 inline-block underline" href="/admin/sellers/offboarding">Seller offboarding</Link><AdminSellersList /></>;
}
