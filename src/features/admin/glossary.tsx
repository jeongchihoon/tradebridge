"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { useMutate, useOp, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Field, Input, Select, Table, Td, Textarea, Th } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryState, SearchInput, TagInput } from "@/components/shared";
import { GLOSSARY_CATEGORY_LABELS } from "@/config/catalog";
import type { GlossaryCategory, GlossaryTerm } from "@/types/domain";

type Draft = { ko: string; en: string; aliases: string[]; avoid: string[]; description: string; category: GlossaryCategory };
const blank: Draft = { ko: "", en: "", aliases: [], avoid: [], description: "", category: "INGREDIENT" };

export function GlossaryAdminView() {
  const tx = useTx();
  const q = useOp("glossary.list");
  const del = useMutate("glossary.delete", { success: tx({ ko: "삭제했습니다", en: "Deleted" }) });
  const [filter, setFilter] = React.useState("");
  const [cat, setCat] = React.useState<"" | GlossaryCategory>("");
  return (
    <div>
      <PageHeader title={tx({ ko: "화장품·무역 전문 용어 사전", en: "Cosmetics & trade glossary" })}
        description={tx({ ko: "실시간 통역 모델은 사용자 정의 용어집을 지원하지 않으므로, 이 사전은 통역 후 검증·정정 단계에서 사용됩니다. '오역 패턴'은 정정 자막에서 자동 치환됩니다.", en: "The realtime model doesn't accept custom glossaries, so this dictionary drives post-translation verification. 'Known mistranslations' are auto-replaced in corrected subtitles." })}
        actions={<TermDialog trigger={<Button><Plus />{tx({ ko: "용어 등록", en: "Add term" })}</Button>} />} />
      <div className="mb-3 flex gap-2">
        <SearchInput value={filter} onChange={setFilter} placeholder={tx({ ko: "용어 검색", en: "Search terms" })} />
        <Select className="w-40" value={cat} onChange={(e) => setCat(e.target.value as GlossaryCategory)} aria-label="category"><option value="">{tx({ ko: "전체", en: "All" })}</option>{(Object.keys(GLOSSARY_CATEGORY_LABELS) as GlossaryCategory[]).map((k) => <option key={k} value={k}>{tx(GLOSSARY_CATEGORY_LABELS[k])}</option>)}</Select>
      </div>
      <Card><QueryState q={q}>{(list) => (
        <Table>
          <thead><tr><Th>{tx({ ko: "한국어", en: "Korean" })}</Th><Th>{tx({ ko: "영어", en: "English" })}</Th><Th>{tx({ ko: "별칭", en: "Aliases" })}</Th><Th>{tx({ ko: "오역 패턴", en: "Known mistranslations" })}</Th><Th>{tx({ ko: "분류", en: "Category" })}</Th><Th>{tx({ ko: "설명", en: "Description" })}</Th><Th></Th></tr></thead>
          <tbody>{list.filter((t) => (!cat || t.category === cat) && `${t.ko} ${t.en} ${t.aliases.join(" ")}`.toLowerCase().includes(filter.toLowerCase())).map((t) => (
            <tr key={t.id}><Td className="font-medium">{t.ko}</Td><Td>{t.en}</Td><Td className="text-xs">{t.aliases.join(", ")}</Td><Td className="text-xs text-danger">{(t.avoid ?? []).join(", ")}</Td>
              <Td><Badge tone="outline">{tx(GLOSSARY_CATEGORY_LABELS[t.category])}</Badge></Td><Td className="max-w-56 text-xs text-muted-foreground">{t.description}</Td>
              <Td className="space-x-1 whitespace-nowrap text-right"><TermDialog term={t} trigger={<Button size="sm" variant="outline">{tx({ ko: "수정", en: "Edit" })}</Button>} /><Button size="sm" variant="ghost" onClick={() => window.confirm("Delete?") && del.mutate({ id: t.id })}>{tx({ ko: "삭제", en: "Delete" })}</Button></Td></tr>
          ))}</tbody>
        </Table>
      )}</QueryState></Card>
    </div>
  );
}

function TermDialog({ term, trigger }: { term?: GlossaryTerm; trigger: React.ReactNode }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const [d, setD] = React.useState<Draft>(term ? { ko: term.ko, en: term.en, aliases: term.aliases, avoid: term.avoid ?? [], description: term.description, category: term.category } : blank);
  const create = useMutate("glossary.create", { success: tx({ ko: "용어를 등록했습니다", en: "Term added" }), onSuccess: () => { setOpen(false); setD(blank); } });
  const update = useMutate("glossary.update", { success: tx({ ko: "용어를 수정했습니다", en: "Term updated" }), onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={term ? tx({ ko: "용어 수정", en: "Edit term" }) : tx({ ko: "용어 등록", en: "Add term" })}>
        <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (term) update.mutate({ ...d, id: term.id }); else create.mutate(d); }}>
          <Field label={tx({ ko: "한국어", en: "Korean" })} htmlFor="gko"><Input id="gko" required value={d.ko} onChange={(e) => setD({ ...d, ko: e.target.value })} /></Field>
          <Field label={tx({ ko: "영어", en: "English" })} htmlFor="gen"><Input id="gen" required value={d.en} onChange={(e) => setD({ ...d, en: e.target.value })} /></Field>
          <Field className="col-span-2" label={tx({ ko: "별칭", en: "Aliases" })}><TagInput value={d.aliases} onChange={(v) => setD({ ...d, aliases: v })} /></Field>
          <Field className="col-span-2" label={tx({ ko: "오역 패턴 (정정 대상)", en: "Known mistranslations (to correct)" })}><TagInput value={d.avoid} onChange={(v) => setD({ ...d, avoid: v })} /></Field>
          <Field label={tx({ ko: "분류", en: "Category" })} htmlFor="gcat"><Select id="gcat" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as GlossaryCategory })}>{(Object.keys(GLOSSARY_CATEGORY_LABELS) as GlossaryCategory[]).map((k) => <option key={k} value={k}>{tx(GLOSSARY_CATEGORY_LABELS[k])}</option>)}</Select></Field>
          <Field className="col-span-2" label={tx({ ko: "설명", en: "Description" })} htmlFor="gds"><Textarea id="gds" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} /></Field>
          <div className="col-span-2 flex justify-end"><Button type="submit" disabled={create.isPending || update.isPending}>{tx({ ko: "저장", en: "Save" })}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
