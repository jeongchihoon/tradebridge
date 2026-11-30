"use client";
import { useSession } from "@/components/providers/app-providers";
import { ErrorState } from "@/components/shared";
/** Client-side guard for UX only. Authorization is enforced in services/API (and RLS in LIVE). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { actor } = useSession();
  if (actor?.role !== "ADMIN") return <ErrorState error={{ message: "Admins only / 관리자 전용" }} />;
  return <>{children}</>;
}
