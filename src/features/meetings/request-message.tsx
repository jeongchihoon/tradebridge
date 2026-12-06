"use client";
import { useState } from "react";
import { useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/primitives";
import { REQUEST_LANGUAGES, type RequestLanguage } from "@/config/request-languages";
import type { Meeting } from "@/types/domain";

export function RequestMessage({ meeting }: { meeting: Meeting }) {
  const tx = useTx();
  const { actor } = useSession();
  const [language, setLanguage] = useState<RequestLanguage>();
  const sender = actor?.role === meeting.requestedBy;
  // The sender reads their own words; the recipient's translation is folded away and only fetched when opened.
  const [showTheirs, setShowTheirs] = useState(false);
  const q = useOp("meetings.translateRequest", { id: meeting.id, language }, { staleTime: 3600000, retry: false, enabled: !sender || showTheirs });
  const selected = language ?? q.data?.language;
  return (
    <div className="space-y-3 text-[15px]" data-testid="request-message">
      {sender && <p className="whitespace-pre-wrap" data-testid="request-original">{meeting.message}</p>}
      {sender && !showTheirs && <Button size="sm" variant="ghost" onClick={() => setShowTheirs(true)}>{tx({ ko: "상대방이 읽는 번역 보기", en: "See what they read", ja: "相手が読む翻訳を見る" })}</Button>}
      {(!sender || showTheirs) && <>
      <Field label={tx({ ko: "번역 언어", en: "Translation language" })} htmlFor="request-language">
        <Select id="request-language" value={selected ?? ""} onChange={(event) => setLanguage(event.target.value as RequestLanguage)}>
          {!selected && <option value="">{tx({ ko: "상대방 기본 언어", en: "Recipient's default language" })}</option>}
          {Object.entries(REQUEST_LANGUAGES).map(([value, label]) => <option key={value} value={value}>{tx(label)}</option>)}
        </Select>
      </Field>
      {q.isPending && <p role="status" className="text-muted-foreground">{tx({ ko: "요청 내용을 번역하고 있습니다…", en: "Translating the request…" })}</p>}
      {q.isError && <div role="alert" className="space-y-2">
        <p className="text-muted-foreground">{tx({ ko: "번역을 불러오지 못했습니다. 아래 원문을 확인하거나 다시 시도해 주세요.", en: "Could not load the translation. Read the original or try again." })}</p>
        <Button size="sm" variant="outline" onClick={() => void q.refetch()}>{tx({ ko: "번역 다시 시도", en: "Retry translation" })}</Button>
      </div>}
      {q.data?.message && <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{sender ? tx({ ko: "상대방이 확인할 수 있는 번역", en: "Translation available to the recipient" }) : tx({ ko: "자동 번역", en: "Automatic translation" })}</p>
        <p className="whitespace-pre-wrap" lang={q.data.language} dir={q.data.language === "ar" ? "rtl" : undefined} data-testid="request-translated">{q.data.message}</p>
      </div>}
      </>}
      {q.isSuccess && q.data.message === null && <p className="text-muted-foreground" data-demo-mark>{tx({ ko: "DEMO에서는 원문으로 확인합니다. 실제 서비스에서는 선택한 언어로 자동 번역됩니다.", en: "In the trial, messages stay untranslated. The full service translates them into the selected language." })}</p>}
      {!sender && <details open={!q.data?.message}>
        <summary className="cursor-pointer py-2 text-muted-foreground">{tx({ ko: "원문 보기", en: "View original" })}</summary>
        <p className="whitespace-pre-wrap" data-testid="request-original">{meeting.message}</p>
      </details>}
    </div>
  );
}
