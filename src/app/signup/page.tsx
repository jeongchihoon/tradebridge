import { Suspense } from "react";
import { SignupView } from "@/features/auth/signup-view";
export const metadata = { title: "Create account" };
export default function Page() { return <Suspense><SignupView /></Suspense>; }
