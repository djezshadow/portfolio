import { AdminNav } from "@/components/admin/admin-nav";
import { SectionBackLink } from "@/components/section-back-link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <AdminNav />
      <SectionBackLink section="admin" />
      {children}
    </div>
  );
}
