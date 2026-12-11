import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/admin/AdminSkeletons";
import DashboardView from "@/components/admin/DashboardView";
import { getAdminView } from "@/lib/admin/store";

async function DashboardContent() {
  const data = await getAdminView();
  return <DashboardView data={data} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
