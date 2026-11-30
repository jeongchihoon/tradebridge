"use client";
import { Suspense } from "react";
import { MarketplaceView } from "@/features/marketplace/marketplace";
export default function Page() { return <Suspense><MarketplaceView favoritesOnly /></Suspense>; }
