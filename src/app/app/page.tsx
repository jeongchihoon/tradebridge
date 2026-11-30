"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/providers/app-providers";
import { ROLE_HOME } from "@/components/layout/nav";

export default function AppIndex() {
  const { actor } = useSession();
  const router = useRouter();
  useEffect(() => { if (actor) router.replace(ROLE_HOME[actor.role]); }, [actor, router]);
  return null;
}
