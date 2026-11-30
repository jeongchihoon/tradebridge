"use client";
import Link from "next/link";
import { Mail } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState, useFmt } from "@/components/shared";
import { cn } from "@/lib/utils";

export function NotificationsView() {
  const tx = useTx();
  const f = useFmt();
  const q = useOp("notifications.list");
  const read = useMutate("notifications.read", { silent: true });
  const readAll = useMutate("notifications.readAll");
  const emailLabel = (s: string) => s === "SIMULATED" ? tx({ ko: "이메일 모의 발송 (DEMO)", en: "Email simulated (DEMO)" }) : s === "SENT" ? tx({ ko: "이메일 발송됨", en: "Email sent" }) : s === "FAILED" ? tx({ ko: "이메일 실패", en: "Email failed" }) : tx({ ko: "이메일 미발송", en: "No email" });
  return (
    <div>
      <PageHeader title={tx({ ko: "알림 센터", en: "Notifications" })} actions={<Button variant="outline" size="sm" onClick={() => readAll.mutate({})}>{tx({ ko: "모두 읽음", en: "Mark all read" })}</Button>} />
      <QueryState q={q}>{(list) => (
        <Card className="divide-y">
          {list.map((n) => (
            <div key={n.id} className={cn("flex items-start gap-3 px-4 py-3", !n.read && "bg-primary-soft/40")}>
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent")} aria-label={n.read ? "read" : "unread"} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{tx(n.title)}</p>
                <p className="text-sm text-muted-foreground">{tx(n.body)}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{f.dt(n.createdAt)}<Badge tone={n.email.status === "SIMULATED" ? "demo" : n.email.status === "FAILED" ? "danger" : "outline"}><Mail className="size-3" />{emailLabel(n.email.status)}</Badge></p>
              </div>
              {n.link && <Button size="sm" variant="ghost" asChild><Link href={n.link} onClick={() => !n.read && read.mutate({ id: n.id })}>{tx({ ko: "보기", en: "Open" })}</Link></Button>}
              {!n.read && <Button size="sm" variant="ghost" onClick={() => read.mutate({ id: n.id })}>{tx({ ko: "읽음", en: "Read" })}</Button>}
            </div>
          ))}
        </Card>
      )}</QueryState>
    </div>
  );
}
