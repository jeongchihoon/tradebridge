"use client";
import { use } from "react";
import { MeetingRoomView } from "@/features/video/room";
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <MeetingRoomView id={use(params).id} />; }
