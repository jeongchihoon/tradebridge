"use client";
import { useSession } from "@/components/providers/app-providers";
import { ExporterDashboard } from "@/features/dashboard/exporter-dashboard";
import { BuyerDashboard } from "@/features/dashboard/buyer-dashboard";
import { AdminDashboard } from "@/features/admin/admin-dashboard";

export default function DashboardPage() {
  const { actor } = useSession();
  if (!actor) return null;
  if (actor.role === "EXPORTER") return <ExporterDashboard />;
  if (actor.role === "BUYER") return <BuyerDashboard />;
  return <AdminDashboard />;
}
