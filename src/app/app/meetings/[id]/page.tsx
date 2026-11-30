"use client";
import { use } from "react";
import { MeetingDetailView } from "@/features/meetings/meeting-detail";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <MeetingDetailView id={use(params).id} />; }
