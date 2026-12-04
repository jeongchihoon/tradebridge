"use client";

import * as React from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Boxes, Check, ChevronDown, Factory, Handshake, Package, ShoppingCart, Ship, Sparkles, Star, Store, Tag, Warehouse, Infinity as Any, Globe2, Building2 } from "lucide-react";
import { useMutate, useOp, useSession } from "@/components/providers/app-providers";
import { EmptyState, LoadingRows, RawImg } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ChipMulti, Combobox, EASE_OBSIDIAN, FieldShell, GuidedTextarea, MoneyInput, NumberUnitInput, QuantityInput, Segmented, TagField, TextField, UrlField, parseAmountUnit } from "@/components/ui/fields";
import { CoverUploader, DocUploader, LogoUploader, ProductGallery } from "@/components/ui/media";
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, CERTIFICATIONS, CHANNEL_LABELS, COMPANY_BUSINESS_TYPE_LABELS, countryName } from "@/config/catalog";
import { companyToInput } from "@/features/companies/company-form";
import { MeetingComposer } from "@/features/meetings/meeting-composer";
import { BrandPanel } from "@/features/brand/brand-panel";
import { BuyerExplorer } from "@/features/partners/buyer-explorer";
import { BrandProfileCard, ProductTile } from "@/features/partners/profile-cards";
import { cn, normalizeUrl } from "@/lib/utils";
import { companyUpdateSchema, productInputSchema } from "@/lib/validation/schemas";
import type { BuyerType, Channel, Company, Currency, CompanyBusinessType, FileRef, Incoterm, Product, ProductCategory, Visibility } from "@/types/domain";
import { Aside, Block, ChoiceCards, CountryPicker, Initial, VisibilityChoice } from "./kit";
import { digitsOnly, formatBrn, isValidBrn, withCheckDigit } from "@/features/verification/rules";
import { Actions, DemoFill, ErrorLine, PendingNote, Split, SummaryRow, UsageNotes, errText, num, options, submitWith, useStepDraft, type StepApi, type Tx } from "./step-kit";

const lang = (tx: Tx) => tx({ ko: "ko", en: "en", ja: "ja" });

// ── shared bits for steps 1–3 ────────────────────────────────
type Errs = Record<string, string>;
/** Maps zod issue paths to our field ids so each message appears under its own field. */
function zodErrors(err: unknown, map: Record<string, string>, msg: (k: string) => string): Errs | null {
  if (!err || typeof err !== "object" || !("issues" in err)) return null;
  const out: Errs = {};
  for (const i of (err as { issues: { path: (string | number)[] }[] }).issues) {
    const k = map[i.path.join(".")] ?? map[String(i.path[0])];
    if (k && !out[k]) out[k] = msg(k);
  }
  return out;
}
/** Scrolls to and focuses the first field with an error. */
function focusFirst(errs: Errs, order: string[]) {
  const id = order.find((k) => errs[k]);
  if (!id) return;
  requestAnimationFrame(() => { const el = document.getElementById(id); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus({ preventScroll: true }); });
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── 1. Brand profile ─────────────────────────────────────────
export function SellerBrand({ api, company, actorName, actorEmail }: { api: StepApi; company: Company | null; actorName: string; actorEmail: string }) {
  const { tx } = api;
  const create = useMutate("companies.create", { silent: true });
  const update = useMutate("companies.update", { silent: true });
  const [f, setF] = React.useState({
    name: company?.name ?? "", nameEn: company?.nameEn ?? "", brand: company?.brandName ?? "", website: company?.website ?? "", location: company?.location ?? "",
    description: company?.description ?? "", track: company?.salesTrackRecord ?? "", contactName: company?.contact.name ?? actorName, email: company?.contact.email ?? actorEmail,
  });
  const [logo, setLogo] = React.useState<string | null>(company?.logoUrl ?? null);
  const [cover, setCover] = React.useState<string | null>(company?.coverUrl ?? null);
  const [type, setType] = React.useState<CompanyBusinessType[]>(company?.businessType ? [company.businessType] : []);
  const [exportTo, setExportTo] = React.useState<string[]>(company?.currentExportCountries ?? []);
  const [exp, setExp] = React.useState<"NO" | "YES" | null>(company ? (company.currentExportCountries.length || company.salesTrackRecord ? "YES" : "NO") : null);
  const [trackVis, setTrackVis] = React.useState<Visibility>(company?.visibility?.trackRecord ?? "MATCHED");
  // Registration details for the automatic NTS check. Kept out of the step draft (owner/ops only, stored separately).
  const savedIdn = useOp("verification.identity.get", undefined, { enabled: !!company });
  const saveIdn = useMutate("verification.identity.save", { silent: true });
  const [idn, setIdn] = React.useState({ number: "", rep: "", opened: "" });
  const [idnLoaded, setIdnLoaded] = React.useState<unknown>(null);
  if (savedIdn.data && savedIdn.data !== idnLoaded) { const d = savedIdn.data; setIdnLoaded(d); setIdn({ number: formatBrn(d.registrationNumber), rep: d.representativeName ?? "", opened: d.openingDate ?? "" }); }
  const setI = (k: keyof typeof idn) => (e: React.ChangeEvent<HTMLInputElement>) => { const v = k === "number" ? formatBrn(e.target.value) : e.target.value; setIdn({ ...idn, [k]: v }); const key = `ob-${k === "number" ? "bno" : k}`; if (errs[key]) setErrs({ ...errs, [key]: "" }); };
  useStepDraft(api, { f: { ...f, contactName: undefined, email: undefined }, type, exportTo, exp, trackVis }, (d) => {
    if (d.f && typeof d.f === "object") setF((old) => ({ ...old, ...(d.f as Partial<typeof f>) }));
    if (Array.isArray(d.type)) setType(d.type as CompanyBusinessType[]);
    if (Array.isArray(d.exportTo)) setExportTo(d.exportTo as string[]);
    if (d.exp === "YES" || d.exp === "NO") setExp(d.exp);
    if (typeof d.trackVis === "string") setTrackVis(d.trackVis as Visibility);
  });
  const [errs, setErrs] = React.useState<Errs>({});
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); if (errs[`ob-${k}`]) setErrs({ ...errs, [`ob-${k}`]: "" }); };
  const setV = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); if (errs[`ob-${k}`]) setErrs({ ...errs, [`ob-${k}`]: "" }); };
  const ORDER = ["ob-brand", "ob-name", "ob-nameEn", "ob-website", "ob-bno", "ob-rep", "ob-opened", "ob-contactName", "ob-email"];
  const messages: Record<string, string> = {
    "ob-brand": tx({ ko: "브랜드명을 입력해 주세요. 바이어 화면에 가장 크게 보이는 이름입니다.", en: "Enter your brand name — it's the largest name buyers see.", ja: "ブランド名を入力してください。" }),
    "ob-name": tx({ ko: "사업자등록증에 적힌 회사명을 입력해 주세요.", en: "Enter your registered company name.", ja: "登録上の会社名を入力してください。" }),
    "ob-nameEn": tx({ ko: "영문 회사명을 입력해 주세요. 해외 바이어와 계약서에 쓰입니다.", en: "Enter the company name in English (used with overseas buyers).", ja: "英語の会社名を入力してください。" }),
    "ob-website": tx({ ko: "주소 형식을 확인해 주세요. 예: brand.com", en: "Check the address, e.g. brand.com", ja: "アドレスを確認してください（例：brand.com）" }),
    "ob-bno": tx({ ko: "사업자등록번호 10자리를 다시 확인해 주세요. 사업자등록증 맨 위에 있습니다.", en: "Check the 10-digit business registration number.", ja: "事業者登録番号（10桁）を確認してください。" }),
    "ob-rep": tx({ ko: "사업자등록증에 적힌 대표자 이름을 입력해 주세요.", en: "Enter the representative's name as on the certificate.", ja: "代表者名を入力してください。" }),
    "ob-opened": tx({ ko: "사업자등록증의 개업연월일을 입력해 주세요.", en: "Enter the opening date on the certificate.", ja: "開業日を入力してください。" }),
    "ob-contactName": tx({ ko: "미팅 요청을 받을 담당자 이름을 입력해 주세요.", en: "Enter who should receive meeting requests.", ja: "担当者名を入力してください。" }),
    "ob-email": tx({ ko: "이메일 형식이 올바르지 않습니다. 예: name@company.com", en: "That email doesn't look right, e.g. name@company.com", ja: "メール形式が正しくありません（例：name@company.com）" }),
  };

  const submit = async () => {
    setError("");
    const local: Errs = {};
    if (!f.brand.trim()) local["ob-brand"] = messages["ob-brand"];
    if (!f.name.trim()) local["ob-name"] = messages["ob-name"];
    if (!f.nameEn.trim()) local["ob-nameEn"] = messages["ob-nameEn"];
    if (f.website.trim() && !normalizeUrl(f.website)) local["ob-website"] = messages["ob-website"];
    if (!isValidBrn(idn.number)) local["ob-bno"] = messages["ob-bno"];
    if (!idn.rep.trim()) local["ob-rep"] = messages["ob-rep"];
    if (!idn.opened) local["ob-opened"] = messages["ob-opened"];
    if (!f.contactName.trim()) local["ob-contactName"] = messages["ob-contactName"];
    if (!EMAIL.test(f.email.trim())) local["ob-email"] = messages["ob-email"];
    if (Object.keys(local).length) { setErrs(local); focusFirst(local, ORDER); return; }
    try {
      const base = company ? companyToInput(company) : { productCategories: [], targetCountries: [], targetChannels: [], certifications: [] };
      const input = companyUpdateSchema.parse({
        ...base, name: f.name.trim(), nameEn: f.nameEn.trim(), brandName: f.brand.trim(), website: normalizeUrl(f.website) ?? "", location: f.location, description: f.description,
        logoUrl: logo, coverUrl: cover, businessType: type[0] ?? null, currentExportCountries: exp === "YES" ? exportTo : [], salesTrackRecord: exp === "YES" ? f.track : "",
        visibility: { ...(company?.visibility ?? { pricing: "PUBLIC", evidence: "PRIVATE" }), trackRecord: trackVis },
        contact: { ...(company?.contact ?? {}), name: f.contactName.trim(), email: f.email.trim() },
      });
      if (company) await update.mutateAsync({ ...input, id: company.id }); else await create.mutateAsync(input);
      // The registry check runs while the user fills in the next steps; the result is waiting at the request step.
      saveIdn.mutate({ registrationNumber: digitsOnly(idn.number), representativeName: idn.rep.trim(), openingDate: idn.opened });
      await api.next();
    } catch (err) {
      const z = zodErrors(err, { brandName: "ob-brand", name: "ob-name", nameEn: "ob-nameEn", website: "ob-website", "contact.name": "ob-contactName", "contact.email": "ob-email" }, (k) => messages[k]);
      if (z && Object.keys(z).length) { setErrs(z); focusFirst(z, ORDER); } else setError(errText(tx, err));
    }
  };
  const typeOptions = ([
    { value: "BRAND_OWNER", icon: Star, body: tx({ ko: "자체 브랜드를 기획하고 판매합니다", en: "You create and sell your own brand", ja: "自社ブランドを企画・販売" }) },
    { value: "MANUFACTURER", icon: Factory, body: tx({ ko: "OEM·ODM으로 브랜드 제품을 생산합니다", en: "You manufacture for brands (OEM/ODM)", ja: "OEM・ODMで製品を生産" }) },
    { value: "DISTRIBUTOR", icon: Warehouse, body: tx({ ko: "여러 한국 브랜드를 모아 공급합니다", en: "You supply several Korean brands", ja: "複数の韓国ブランドを供給" }) },
  ] as const).map((o) => ({ ...o, title: tx(COMPANY_BUSINESS_TYPE_LABELS[o.value]) }));
  const brandLabel = tx({ ko: "브랜드명", en: "Brand name", ja: "ブランド名" });
  const preview = React.useMemo(() => ({ name: f.name, nameEn: f.nameEn, brandName: f.brand || brandLabel, logoUrl: logo, coverUrl: cover, businessType: type[0] ?? null, location: f.location, website: normalizeUrl(f.website) ?? undefined, description: f.description, currentExportCountries: exp === "YES" ? exportTo : [], productCategories: company?.productCategories ?? [], certifications: company?.certifications ?? [] }), [f, logo, cover, type, exp, exportTo, company, brandLabel]);

  return (
    <form id={api.formId} onSubmit={submitWith(api, submit)} noValidate>
      <Split scene="sellerCompany" wideAside aside={
        <Aside title={tx({ ko: "바이어에게 보이는 프로필", en: "What buyers will see", ja: "バイヤーに表示されるプロフィール" })}>
          <BrandProfileCard c={preview} className="shadow-[var(--shadow-lift)]" />
          <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">{tx({ ko: "입력하는 대로 바로 반영됩니다. 운영팀이 확인한 뒤 해외 바이어에게 공개됩니다.", en: "Updates as you type. Shown to overseas buyers after our team's review.", ja: "入力に合わせて更新されます。運営確認後にバイヤーへ公開されます。" })}</p>
        </Aside>
      }>
        <DemoFill api={api} onFill={() => {
          setF((x) => ({ ...x, brand: "SOOM LAB", name: "숨랩 주식회사", nameEn: "SOOM LAB Co., Ltd.", website: "soomlab.example", location: tx({ ko: "서울", en: "Seoul", ja: "ソウル" }), description: tx({ ko: "민감 피부를 위한 저자극 스킨케어 브랜드입니다. (체험용 가상 회사)", en: "A gentle skincare brand for sensitive skin. (Fictional demo company)", ja: "敏感肌向けの低刺激スキンケアブランドです。（体験用の架空の会社）" }) }));
          setType(["BRAND_OWNER"]); setExp("NO");
          setIdn({ number: formatBrn(withCheckDigit("220811234")), rep: "김민지", opened: "2020-05-11" });
          setErrs({});
        }} />
        <Block title={tx({ ko: "브랜드 기본 정보", en: "Brand basics", ja: "ブランド基本情報" })} required>
          <div className="grid gap-6">
            <FieldShell label={brandLabel} htmlFor="ob-brand" tag="required" error={errs["ob-brand"]} hint={tx({ ko: "바이어가 검색하고 기억하는 이름입니다.", en: "The name buyers search for and remember.", ja: "バイヤーが検索し記憶する名前です。" })}>
              <TextField id="ob-brand" autoComplete="organization" maxLength={200} value={f.brand} onChange={set("brand")} invalid={!!errs["ob-brand"]} aria-required />
            </FieldShell>
            <div className="grid gap-6 sm:grid-cols-2">
              <FieldShell label={tx({ ko: "회사명 (한글)", en: "Company name (Korean)", ja: "会社名（韓国語）" })} htmlFor="ob-name" tag="required" error={errs["ob-name"]}>
                <TextField id="ob-name" maxLength={200} value={f.name} onChange={set("name")} invalid={!!errs["ob-name"]} aria-required />
              </FieldShell>
              <FieldShell label={tx({ ko: "회사명 (영문)", en: "Company name (English)", ja: "会社名（英語）" })} htmlFor="ob-nameEn" tag="required" error={errs["ob-nameEn"]}>
                <TextField id="ob-nameEn" maxLength={200} value={f.nameEn} onChange={set("nameEn")} invalid={!!errs["ob-nameEn"]} aria-required />
              </FieldShell>
            </div>
            <FieldShell label={tx({ ko: "웹사이트", en: "Website", ja: "ウェブサイト" })} htmlFor="ob-website" tag="optional" error={errs["ob-website"]}>
              <UrlField id="ob-website" placeholder="brand.com" maxLength={300} value={f.website} onChange={setV("website")} invalid={!!errs["ob-website"]} />
            </FieldShell>
          </div>
        </Block>

        <Block title={tx({ ko: "사업자 확인", en: "Business registration", ja: "事業者確認" })} required description={tx({ ko: "사업자등록증에 있는 정보 그대로 입력하면 국세청 정보로 바로 확인합니다. 번호는 바이어에게 보이지 않습니다.", en: "Enter the details on your registration certificate; we check them with the National Tax Service. Buyers never see the number.", ja: "登録証の情報で国税庁に照会します。番号はバイヤーに表示されません。" })}>
          <div className="grid gap-6">
            <FieldShell label={tx({ ko: "사업자등록번호", en: "Business registration number", ja: "事業者登録番号" })} htmlFor="ob-bno" tag="required" error={errs["ob-bno"]} hint={tx({ ko: "사업자등록증 맨 위 10자리", en: "10 digits at the top of the certificate", ja: "登録証の10桁" })}>
              <TextField id="ob-bno" inputMode="numeric" autoComplete="off" placeholder="000-00-00000" maxLength={12} value={idn.number} onChange={setI("number")} invalid={!!errs["ob-bno"]} aria-required />
            </FieldShell>
            <div className="grid gap-6 sm:grid-cols-2">
              <FieldShell label={tx({ ko: "대표자명", en: "Representative", ja: "代表者名" })} htmlFor="ob-rep" tag="required" error={errs["ob-rep"]}>
                <TextField id="ob-rep" autoComplete="off" maxLength={60} value={idn.rep} onChange={setI("rep")} invalid={!!errs["ob-rep"]} aria-required />
              </FieldShell>
              <FieldShell label={tx({ ko: "개업연월일", en: "Opening date", ja: "開業日" })} htmlFor="ob-opened" tag="required" error={errs["ob-opened"]}>
                <TextField id="ob-opened" type="date" max={new Date().toISOString().slice(0, 10)} value={idn.opened} onChange={setI("opened")} invalid={!!errs["ob-opened"]} aria-required />
              </FieldShell>
            </div>
          </div>
        </Block>

        <Block later title={tx({ ko: "로고와 대표 이미지", en: "Logo and cover", ja: "ロゴとカバー画像" })} description={tx({ ko: "직접 촬영했거나 사용 권한이 있는 이미지만 올려 주세요.", en: "Only images you own or are allowed to use.", ja: "自社撮影または使用権のある画像のみ。" })}>
          <div className="grid gap-6">
            <LogoUploader value={logo} onChange={setLogo} name={f.brand} testId="ob-logo" />
            <CoverUploader value={cover} onChange={setCover} testId="ob-cover" />
          </div>
        </Block>

        <Block title={tx({ ko: "회사 유형", en: "Company type", ja: "会社の種類" })}>
          <ChoiceCards label={tx({ ko: "회사 유형", en: "Company type", ja: "会社の種類" })} options={typeOptions} value={type} onChange={setType} columns={3} stacked />
        </Block>

        <Block later title={tx({ ko: "브랜드 소개", en: "About the brand", ja: "ブランド紹介" })} description={tx({ ko: "바이어가 가장 먼저 읽는 글입니다. 아래 버튼으로 문장을 시작해 보세요.", en: "The first thing buyers read. Use the prompts below to get started.", ja: "バイヤーが最初に読む文章です。下のボタンで書き始めましょう。" })}>
          <div className="grid gap-6">
            <GuidedTextarea id="ob-desc" aria-label={tx({ ko: "브랜드 소개", en: "About the brand", ja: "ブランド紹介" })} max={1500} rows={5} value={f.description} onChange={setV("description")}
              placeholder={tx({ ko: "예: 제주 원료로 만드는 민감 피부 스킨케어 브랜드입니다.", en: "e.g. Sensitive-skin care made with Jeju botanicals.", ja: "例：済州の原料で作る敏感肌向けスキンケア。" })}
              prompts={[
                { label: tx({ ko: "브랜드 철학", en: "Philosophy", ja: "ブランド哲学" }), start: tx({ ko: "저희 브랜드는 ", en: "Our brand ", ja: "私たちのブランドは" }) },
                { label: tx({ ko: "대표 제품", en: "Hero products", ja: "代表製品" }), start: tx({ ko: "대표 제품은 ", en: "Our hero product is ", ja: "代表製品は" }) },
                { label: tx({ ko: "강점", en: "Strengths", ja: "強み" }), start: tx({ ko: "가장 큰 강점은 ", en: "What sets us apart is ", ja: "最大の強みは" }) },
                { label: tx({ ko: "실적·인증", en: "Track record", ja: "実績・認証" }), start: tx({ ko: "주요 실적과 인증으로는 ", en: "Our track record includes ", ja: "主な実績と認証は" }) },
              ]} />
            <FieldShell label={tx({ ko: "소재지", en: "Location", ja: "所在地" })} htmlFor="ob-location" tag="optional">
              <TextField id="ob-location" placeholder={tx({ ko: "예: 서울 성동구", en: "e.g. Seoul", ja: "例：ソウル" })} maxLength={200} value={f.location} onChange={set("location")} />
            </FieldShell>
          </div>
        </Block>

        <Block title={tx({ ko: "수출 경험", en: "Export experience", ja: "輸出経験" })} description={tx({ ko: "수출 경험이 없어도 가입할 수 있습니다. 바이어 추천과 미팅 준비에 참고합니다.", en: "No export experience is needed. Used for buyer recommendations and meeting preparation.", ja: "輸出経験がなくても登録できます。バイヤー推薦と商談準備に使います。" })}>
          <Segmented label={tx({ ko: "수출 경험", en: "Export experience", ja: "輸出経験" })} value={exp} onChange={setExp} options={[
            { value: "NO", label: tx({ ko: "아직 없음", en: "Not yet", ja: "まだない" }) },
            { value: "YES", label: tx({ ko: "수출하고 있어요", en: "We already export", ja: "輸出している" }) },
          ]} />
          <AnimatePresence initial={false}>
            {exp === "YES" && (
              <motion.div key="yes" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.26, ease: EASE_OBSIDIAN }} className="overflow-hidden">
                <div className="grid gap-6 pt-6">
                  <FieldShell label={tx({ ko: "주요 수출 국가", en: "Main export countries", ja: "主な輸出国" })} tag="optional">
                    <CountryPicker label={tx({ ko: "주요 수출 국가", en: "Main export countries", ja: "主な輸出国" })} value={exportTo} onChange={setExportTo} />
                  </FieldShell>
                  <FieldShell label={tx({ ko: "판매 실적·입점처", en: "Sales track record", ja: "販売実績・取引先" })} htmlFor="ob-track" tag="optional" aside={<VisibilityChoice value={trackVis} onChange={setTrackVis} tx={tx} />}
                    hint={tx({ ko: "공개 범위를 정할 수 있습니다. '비공개'는 운영팀 확인에만 쓰입니다.", en: "You choose who sees this. 'Private' is used only for our review.", ja: "公開範囲を選べます。" })}>
                    <GuidedTextarea id="ob-track" rows={3} max={2000} value={f.track} onChange={setV("track")} placeholder={tx({ ko: "예: 일본 큐텐 입점 (2024~), 베트남 유통사 1곳과 거래 중", en: "e.g. On Qoo10 Japan since 2024; one distributor in Vietnam", ja: "例：Qoo10 Japan出店（2024〜）" })} />
                  </FieldShell>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Block>

        <Block title={tx({ ko: "담당자", en: "Contact", ja: "担当者" })} required description={tx({ ko: "미팅 요청과 알림을 받을 연락처입니다. 상대에게는 미팅이 확정된 뒤에만 보입니다.", en: "Where meeting requests and alerts go. Shown to partners only after a meeting is confirmed.", ja: "商談リクエストと通知の連絡先です。" })}>
          <div className="grid gap-6 sm:grid-cols-2">
            <FieldShell label={tx({ ko: "담당자 이름", en: "Contact name", ja: "担当者名" })} htmlFor="ob-contactName" tag="required" error={errs["ob-contactName"]}>
              <TextField id="ob-contactName" autoComplete="name" maxLength={200} value={f.contactName} onChange={set("contactName")} invalid={!!errs["ob-contactName"]} aria-required />
            </FieldShell>
            <FieldShell label={tx({ ko: "업무용 이메일", en: "Work email", ja: "業務用メール" })} htmlFor="ob-email" tag="required" error={errs["ob-email"]}>
              <TextField id="ob-email" type="email" autoComplete="email" maxLength={200} value={f.email} onChange={set("email")} invalid={!!errs["ob-email"]} aria-required />
            </FieldShell>
          </div>
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} first form primary={tx({ ko: "저장하고 제품 등록", en: "Save and add a product", ja: "保存して製品登録へ" })} hint={tx({ ko: "입력한 내용은 계정에 저장되어 다른 기기에서도 이어집니다.", en: "Saved to your account — continue on any device.", ja: "アカウントに保存され、他の端末でも続けられます。" })} />
    </form>
  );
}

// ── 2. First product ─────────────────────────────────────────
export function SellerProduct({ api, company }: { api: StepApi; company: Company }) {
  const list = useOp("products.list", { companyId: company.id });
  if (list.isLoading) return <LoadingRows rows={5} />;
  const existing = list.data ?? [];
  return <ProductEditor key={company.id} api={api} company={company} existing={existing} />;
}

const CATEGORY_TREE: { label: { ko: string; en: string; ja: string }; items: { v: ProductCategory; hint: { ko: string; en: string; ja: string } }[] }[] = [
  { label: { ko: "페이스 케어", en: "Face care", ja: "フェイスケア" }, items: [
    { v: "SKINCARE", hint: { ko: "토너·세럼·크림", en: "toner, serum, cream", ja: "化粧水・美容液・クリーム" } },
    { v: "CLEANSING", hint: { ko: "폼·오일·밤", en: "foam, oil, balm", ja: "フォーム・オイル" } },
    { v: "MASK_PACK", hint: { ko: "시트·워시오프", en: "sheet, wash-off", ja: "シート・洗い流し" } },
    { v: "SUNCARE", hint: { ko: "선크림·선스틱", en: "sunscreen, stick", ja: "日焼け止め" } },
  ] },
  { label: { ko: "메이크업·향", en: "Makeup & fragrance", ja: "メイク・香り" }, items: [
    { v: "MAKEUP", hint: { ko: "베이스·립·아이", en: "base, lip, eye", ja: "ベース・リップ・アイ" } },
    { v: "FRAGRANCE", hint: { ko: "향수·바디미스트", en: "perfume, mist", ja: "香水・ミスト" } },
  ] },
  { label: { ko: "헤어·바디", en: "Hair & body", ja: "ヘア・ボディ" }, items: [
    { v: "HAIRCARE", hint: { ko: "샴푸·트리트먼트", en: "shampoo, treatment", ja: "シャンプー・トリートメント" } },
    { v: "BODYCARE", hint: { ko: "로션·워시", en: "lotion, wash", ja: "ローション・ウォッシュ" } },
    { v: "MENS", hint: { ko: "올인원·쉐이빙", en: "all-in-one, shaving", ja: "オールインワン" } },
  ] },
];
const FEATURE_PRESETS = [
  { ko: "저자극", en: "Gentle", ja: "低刺激" }, { ko: "비건", en: "Vegan", ja: "ヴィーガン" }, { ko: "무향", en: "Fragrance-free", ja: "無香料" }, { ko: "피부과 테스트 완료", en: "Dermatologist tested", ja: "皮膚科テスト済み" },
  { ko: "민감 피부용", en: "For sensitive skin", ja: "敏感肌用" }, { ko: "보습", en: "Hydrating", ja: "保湿" }, { ko: "진정", en: "Soothing", ja: "鎮静" }, { ko: "미백 기능성", en: "Brightening", ja: "美白" },
  { ko: "주름 개선", en: "Anti-wrinkle", ja: "シワ改善" }, { ko: "친환경 포장", en: "Eco packaging", ja: "エコ包装" },
];
const INGREDIENTS = ["Centella Asiatica", "Niacinamide", "Hyaluronic Acid", "Ceramide", "Panthenol", "Madecassoside", "Heartleaf", "Mugwort", "Rice Extract", "Green Tea", "Propolis", "Snail Mucin", "Peptide", "Retinol", "Vitamin C", "Collagen", "Squalane", "Tea Tree"];

function ProductEditor({ api, company, existing }: { api: StepApi; company: Company; existing: Product[] }) {
  const { tx } = api;
  const [activeId, setActiveId] = React.useState<string | null>(existing[0]?.id ?? null);
  const p0 = existing.find((product) => product.id === activeId);
  const create = useMutate("products.create", { silent: true });
  const update = useMutate("products.update", { silent: true });
  const updateCompany = useMutate("companies.update", { silent: true });
  const [images, setImages] = React.useState<FileRef[]>(p0?.images ?? []);
  const [f, setF] = React.useState({
    name: p0?.name ?? "", nameEn: p0?.nameEn ?? "", volume: p0?.volume ?? "", description: p0?.description ?? "",
    moq: p0?.moq?.toString() ?? "", price: p0?.unitPrice?.toString() ?? "", lead: p0?.leadTimeDays?.toString() ?? "",
  });
  const [category, setCategory] = React.useState<ProductCategory[]>(p0?.category ? [p0.category] : []);
  const [currency, setCurrency] = React.useState<Currency>(p0?.currency ?? "USD");
  const [sample, setSample] = React.useState<"YES" | "NO" | null>(p0 ? (p0.sampleAvailable ? "YES" : "NO") : null);
  const [trialSupply, setTrialSupply] = React.useState<"AVAILABLE" | "NEGOTIABLE" | "UNAVAILABLE" | null>(p0?.trialSupply ?? null);
  const [trialMinimum, setTrialMinimum] = React.useState(p0?.trialMinimum?.toString() ?? "");
  const [incoterms, setIncoterms] = React.useState<Incoterm[]>(p0?.tradeTerms.incoterms ?? []);
  const [ingredients, setIngredients] = React.useState<string[]>(p0?.keyIngredients ?? []);
  const [features, setFeatures] = React.useState<string[]>(p0?.differentiators ?? []);
  const [certs, setCerts] = React.useState<string[]>(p0?.certifications ?? []);
  const [catalog, setCatalog] = React.useState<FileRef | null>(company.catalogFile ?? null);
  useStepDraft(api, { activeId, f, category, currency, ingredients, features, certs, sample, trialSupply, trialMinimum, incoterms }, (d) => {
    if ("activeId" in d) setActiveId(typeof d.activeId === "string" ? d.activeId : null);
    if (d.f && typeof d.f === "object") setF((old) => ({ ...old, ...(d.f as Partial<typeof f>) }));
    if (Array.isArray(d.category)) setCategory(d.category as ProductCategory[]);
    if (typeof d.currency === "string") setCurrency(d.currency as Currency);
    if (Array.isArray(d.ingredients)) setIngredients(d.ingredients as string[]);
    if (Array.isArray(d.features)) setFeatures(d.features as string[]);
    if (Array.isArray(d.certs)) setCerts(d.certs as string[]);
    if (d.sample === "YES" || d.sample === "NO") setSample(d.sample);
    if (d.trialSupply === "AVAILABLE" || d.trialSupply === "NEGOTIABLE" || d.trialSupply === "UNAVAILABLE") setTrialSupply(d.trialSupply);
    if (typeof d.trialMinimum === "string") setTrialMinimum(d.trialMinimum);
    if (Array.isArray(d.incoterms)) setIncoterms(d.incoterms as Incoterm[]);
  });
  const [more, setMore] = React.useState(!!(ingredients.length || features.length || certs.length || catalog));
  const [view, setView] = React.useState<"catalog" | "card">("catalog");
  const [errs, setErrs] = React.useState<Errs>({});
  const [error, setError] = React.useState("");
  const clear = (id: string) => errs[id] && setErrs({ ...errs, [id]: "" });
  const setV = (k: keyof typeof f, id: string) => (v: string) => { setF((x) => ({ ...x, [k]: v })); clear(id); };
  const price = num(f.price);
  const ORDER = ["ob-p-name", "ob-p-nameEn", "ob-p-cat", "ob-p-vol", "ob-p-desc", "ob-p-moq", "ob-p-price", "ob-p-lead"];
  const msg: Record<string, string> = {
    "ob-p-name": tx({ ko: "제품명을 입력해 주세요.", en: "Enter the product name.", ja: "製品名を入力してください。" }),
    "ob-p-nameEn": tx({ ko: "영문 제품명을 입력해 주세요. 해외 바이어에게 이 이름으로 보입니다.", en: "Enter the English product name buyers will see.", ja: "英語の製品名を入力してください。" }),
    "ob-p-cat": tx({ ko: "제품 종류를 골라 주세요.", en: "Choose a category.", ja: "カテゴリーを選んでください。" }),
    "ob-p-vol": tx({ ko: "용량을 숫자로 입력해 주세요. 예: 50 ml", en: "Enter the size as a number, e.g. 50 ml", ja: "容量を数字で入力してください。" }),
    "ob-p-desc": tx({ ko: "제품을 한두 문장으로 소개해 주세요.", en: "Describe the product in a sentence or two.", ja: "製品を1〜2文で紹介してください。" }),
    "ob-p-moq": tx({ ko: "최소 주문 수량을 1개 이상으로 입력해 주세요.", en: "Enter a minimum order of at least 1.", ja: "最小注文数量を1以上で入力してください。" }),
    "ob-p-price": tx({ ko: "단가는 0보다 커야 합니다. 협의하려면 비워 두세요.", en: "Price must be above 0 — leave it empty to show 'Price on request'.", ja: "単価は0より大きくしてください。" }),
    "ob-p-lead": tx({ ko: "생산 기간은 1~365일 사이로 입력해 주세요.", en: "Lead time must be 1–365 days.", ja: "リードタイムは1〜365日で入力してください。" }),
    "ob-p-sample": tx({ ko: "샘플 제공 여부를 골라 주세요. 아직 모르시면 저장 후 나가서 나중에 입력할 수 있습니다.", en: "Choose whether you can provide samples. If unsure, save a draft and return later.", ja: "サンプル提供の可否を選んでください。未定なら下書きで保存できます。" }),
  };

  const resetForNextProduct = () => {
    setActiveId(null);
    setImages([]);
    setF({ name: "", nameEn: "", volume: "", description: "", moq: "", price: "", lead: "" });
    setCategory([]);
    setCurrency("USD");
    setSample(null);
    setTrialSupply(null);
    setTrialMinimum("");
    setIncoterms([]);
    setIngredients([]);
    setFeatures([]);
    setCerts([]);
    setMore(false);
    setErrs({});
    setError("");
  };
  const submit = async (destination: "next" | "another") => {
    setError("");
    const local: Errs = {};
    if (!f.name.trim()) local["ob-p-name"] = msg["ob-p-name"];
    if (!f.nameEn.trim()) local["ob-p-nameEn"] = msg["ob-p-nameEn"];
    if (!category[0]) local["ob-p-cat"] = msg["ob-p-cat"];
    if (!parseAmountUnit(f.volume).n.trim()) local["ob-p-vol"] = msg["ob-p-vol"];
    if (!f.description.trim()) local["ob-p-desc"] = msg["ob-p-desc"];
    if (!(Number(f.moq) >= 1)) local["ob-p-moq"] = msg["ob-p-moq"];
    if (price != null && !(price > 0)) local["ob-p-price"] = msg["ob-p-price"];
    if (!(Number(f.lead) >= 1 && Number(f.lead) <= 365)) local["ob-p-lead"] = msg["ob-p-lead"];
    if (!sample) local["ob-p-sample"] = msg["ob-p-sample"];
    if (trialSupply === "AVAILABLE" && trialMinimum && !(Number(trialMinimum) >= 1)) local["ob-p-trial-min"] = tx({ ko: "시험 주문 최소 수량을 1개 이상으로 입력해 주세요.", en: "Enter a trial minimum of at least 1.", ja: "試験注文の最小数量は1以上を入力してください。" });
    if (Object.keys(local).length) { setErrs(local); focusFirst(local, ORDER); return; }
    try {
      const input = productInputSchema.parse({
        name: f.name.trim(), nameEn: f.nameEn.trim(), brand: company.brandName, category: category[0], description: f.description, keyIngredients: ingredients, differentiators: features, volume: f.volume,
        unitPrice: price, priceNegotiable: price == null, currency, moq: Number(f.moq), trialSupply, trialMinimum: trialSupply === "AVAILABLE" ? num(trialMinimum) : null, leadTimeDays: Number(f.lead), sampleAvailable: sample === "YES",
        targetCountries: p0?.targetCountries ?? [], certifications: certs, documents: p0?.documents ?? [], tradeTerms: { ...(p0?.tradeTerms ?? {}), incoterms }, images, isPublic: p0?.isPublic ?? true,
      });
      if (p0) await update.mutateAsync({ ...input, id: p0.id });
      else {
        const created = await create.mutateAsync(input);
        setActiveId(created.id);
      }
      if ((catalog?.url ?? null) !== (company.catalogFile?.url ?? null)) await updateCompany.mutateAsync({ ...companyToInput(company), id: company.id, catalogFile: catalog });
      if (destination === "another") {
        api.draft?.clear?.();
        resetForNextProduct();
        toast.success(tx({ ko: "제품을 저장했습니다. 다음 제품을 입력하세요.", en: "Product saved. Add another product.", ja: "製品を保存しました。次の製品を入力してください。" }));
      } else await api.next();
    } catch (err) {
      const z = zodErrors(err, { name: "ob-p-name", nameEn: "ob-p-nameEn", category: "ob-p-cat", volume: "ob-p-vol", description: "ob-p-desc", moq: "ob-p-moq", unitPrice: "ob-p-price", leadTimeDays: "ob-p-lead" }, (k) => msg[k]);
      if (z && Object.keys(z).length) { setErrs(z); focusFirst(z, ORDER); } else setError(errText(tx, err));
    }
  };
  const L = lang(tx);
  const groups = CATEGORY_TREE.map((g) => ({ label: tx(g.label), items: g.items.map((it) => ({ value: it.v, label: tx(CATEGORY_LABELS[it.v]), hint: tx(it.hint) })) }));
  const featureOpts = [...FEATURE_PRESETS.map((x) => tx(x)), ...features.filter((x) => !FEATURE_PRESETS.some((p) => tx(p) === x))].map((x) => ({ value: x, label: x }));
  const draft = { name: f.name || tx({ ko: "제품명", en: "Product name", ja: "製品名" }), nameEn: f.nameEn, brand: company.brandName, category: category[0], images, volume: f.volume, moq: num(f.moq) ?? undefined, unitPrice: price, priceNegotiable: price == null, currency, certifications: certs, keyIngredients: ingredients, differentiators: features, leadTimeDays: num(f.lead) ?? undefined };
  const blankNew = !activeId && !images.length && !Object.values(f).some((value) => value.trim()) && !category.length && !ingredients.length && !features.length && !certs.length && !sample && !trialSupply && !trialMinimum && !incoterms.length && (catalog?.url ?? null) === (company.catalogFile?.url ?? null);

  return (
    <form id={api.formId} onSubmit={(event) => {
      const destination = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another" ? "another" : "next";
      submitWith(api, () => submit(destination))(event);
    }} noValidate>
      <Split scene="sellerProduct" aside={
        <Aside title={tx({ ko: "제품 미리보기", en: "Your product preview", ja: "製品プレビュー" })} action={<Segmented size="sm" label={tx({ ko: "미리보기 형식", en: "Preview", ja: "プレビュー形式" })} value={view} onChange={setView} options={[{ value: "catalog", label: tx({ ko: "카탈로그", en: "Catalogue", ja: "カタログ" }) }, { value: "card", label: tx({ ko: "목록 카드", en: "List card", ja: "一覧カード" }) }]} />}>
          {view === "catalog" ? <CatalogPreview p={draft} logo={company.logoUrl} lang={L} tx={tx} /> : <ProductTile p={draft} brandLogo={company.logoUrl} className="shadow-[var(--shadow-lift)]" />}
          {existing.length > 0 && <p className="mt-3 text-[14px] text-muted-foreground">{tx({ ko: `등록된 제품 ${existing.length}개`, en: `${existing.length} products saved`, ja: `登録製品 ${existing.length}件` })}</p>}
        </Aside>
      }>
        <DemoFill api={api} onFill={() => {
          setF({ name: tx({ ko: "시카 진정 크림", en: "Cica Calming Cream", ja: "シカ鎮静クリーム" }), nameEn: "Cica Calming Cream", volume: "50 ml", description: tx({ ko: "병풀 추출물을 넣은 진정 크림입니다. (체험용 가상 제품)", en: "A calming cream with centella extract. (Fictional demo product)", ja: "ツボクサエキス配合の鎮静クリームです。（体験用の架空の製品）" }), moq: "500", price: "6.5", lead: "30" });
          setCategory(["SKINCARE"]); setCurrency("USD"); setSample("YES"); setErrs({});
        }} />
        {existing.length > 0 && (
          <section className="mb-8 rounded-[14px] border border-border bg-porcelain px-5 py-4" aria-label={tx({ ko: "등록한 제품", en: "Saved products", ja: "登録した製品" })} data-testid="onboarding-products">
            <p className="text-[14px] font-semibold text-foreground">{tx({ ko: `등록한 제품 ${existing.length}개`, en: `${existing.length} saved products`, ja: `登録した製品 ${existing.length}件` })}</p>
            <ul className="mt-2 space-y-1 text-[14px] text-muted-foreground">{existing.map((product) => <li key={product.id}>{product.name} · {product.nameEn}</li>)}</ul>
          </section>
        )}
        <Block later title={tx({ ko: "제품 사진", en: "Product photos", ja: "製品写真" })} description={tx({ ko: "첫 번째 사진이 대표 사진입니다. 직접 촬영했거나 사용 권한이 있는 사진만 올려 주세요.", en: "The first photo is the main one. Only photos you own or may use.", ja: "1枚目がメイン写真です。自社撮影または使用権のある写真のみ。" })}>
          <ProductGallery compact images={images} onChange={setImages} testId="ob-product-main" />
        </Block>

        <Block required title={tx({ ko: "기본 정보", en: "Basics", ja: "基本情報" })}>
          <div className="grid gap-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <FieldShell label={tx({ ko: "제품명 (한글)", en: "Product name (Korean)", ja: "製品名（韓国語）" })} htmlFor="ob-p-name" tag="required" error={errs["ob-p-name"]}>
                <TextField id="ob-p-name" maxLength={200} value={f.name} onChange={(e) => setV("name", "ob-p-name")(e.target.value)} invalid={!!errs["ob-p-name"]} aria-required />
              </FieldShell>
              <FieldShell label={tx({ ko: "제품명 (영문)", en: "Product name (English)", ja: "製品名（英語）" })} htmlFor="ob-p-nameEn" tag="required" error={errs["ob-p-nameEn"]}>
                <TextField id="ob-p-nameEn" maxLength={200} value={f.nameEn} onChange={(e) => setV("nameEn", "ob-p-nameEn")(e.target.value)} invalid={!!errs["ob-p-nameEn"]} aria-required />
              </FieldShell>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <FieldShell label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })} htmlFor="ob-p-cat" tag="required" error={errs["ob-p-cat"]}>
                <Combobox id="ob-p-cat" label={tx({ ko: "제품 종류", en: "Category", ja: "カテゴリー" })} groups={groups} value={category} onChange={(v) => { setCategory(v); clear("ob-p-cat"); }} invalid={!!errs["ob-p-cat"]}
                  placeholder={tx({ ko: "제품 종류 선택", en: "Choose a category", ja: "カテゴリーを選択" })} searchPlaceholder={tx({ ko: "예: 세럼, 선크림", en: "e.g. serum, sunscreen", ja: "例：美容液" })} />
              </FieldShell>
              <FieldShell label={tx({ ko: "용량", en: "Size", ja: "容量" })} htmlFor="ob-p-vol" tag="required" error={errs["ob-p-vol"]}>
                <NumberUnitInput id="ob-p-vol" placeholder="50" value={f.volume} onChange={setV("volume", "ob-p-vol")} invalid={!!errs["ob-p-vol"]} />
              </FieldShell>
            </div>
            <FieldShell label={tx({ ko: "제품 소개", en: "Description", ja: "製品紹介" })} htmlFor="ob-p-desc" tag="required" error={errs["ob-p-desc"]}>
              <GuidedTextarea id="ob-p-desc" rows={4} max={2000} value={f.description} onChange={setV("description", "ob-p-desc")} invalid={!!errs["ob-p-desc"]}
                placeholder={tx({ ko: "예: 병풀 추출물 70%로 예민해진 피부를 진정시키는 앰플입니다.", en: "e.g. A soothing ampoule with 70% centella extract.", ja: "例：ツボクサエキス70%の鎮静アンプル。" })}
                prompts={[
                  { label: tx({ ko: "주요 효능", en: "Benefits", ja: "主な効能" }), start: tx({ ko: "주요 효능은 ", en: "Key benefits: ", ja: "主な効能は" }) },
                  { label: tx({ ko: "추천 대상", en: "Who it's for", ja: "おすすめ対象" }), start: tx({ ko: "추천 대상은 ", en: "Made for ", ja: "おすすめは" }) },
                  { label: tx({ ko: "사용감", en: "Texture", ja: "使用感" }), start: tx({ ko: "사용감은 ", en: "The texture is ", ja: "使用感は" }) },
                ]} />
            </FieldShell>
          </div>
        </Block>

        <Block required title={tx({ ko: "기본 거래 조건", en: "Basic trade terms", ja: "基本取引条件" })} description={tx({ ko: "공급 단가를 비워 두면 '가격 협의'로 표시됩니다.", en: "Leave the price empty to show 'Price on request'.", ja: "単価を空欄にすると「価格応相談」と表示されます。" })}>
          <div className="grid gap-6 md:grid-cols-2">
            <FieldShell label={tx({ ko: "최소 주문 수량 (MOQ)", en: "Minimum order (MOQ)", ja: "最小注文数量（MOQ）" })} htmlFor="ob-p-moq" tag="required" error={errs["ob-p-moq"]}>
              <QuantityInput id="ob-p-moq" value={f.moq} onChange={setV("moq", "ob-p-moq")} min={1} step={100} unit={tx({ ko: "개", en: "units", ja: "個" })} placeholder="500" invalid={!!errs["ob-p-moq"]} />
            </FieldShell>
            <FieldShell label={tx({ ko: "공급 단가", en: "Unit price", ja: "供給単価" })} htmlFor="ob-p-price" tag="optional" error={errs["ob-p-price"]}>
              <MoneyInput id="ob-p-price" amount={f.price} onAmount={setV("price", "ob-p-price")} currency={currency} onCurrency={setCurrency} placeholder="0.00" invalid={!!errs["ob-p-price"]} />
            </FieldShell>
            <FieldShell label={tx({ ko: "생산·출고 기간", en: "Lead time", ja: "リードタイム" })} htmlFor="ob-p-lead" tag="required" error={errs["ob-p-lead"]}>
              <QuantityInput id="ob-p-lead" value={f.lead} onChange={setV("lead", "ob-p-lead")} min={1} max={365} step={1} unit={tx({ ko: "일", en: "days", ja: "日" })} invalid={!!errs["ob-p-lead"]} />
            </FieldShell>
            <FieldShell label={tx({ ko: "샘플 제공", en: "Samples", ja: "サンプル提供" })} tag="required" error={errs["ob-p-sample"]}>
              <Segmented testId="ob-p-sample" label={tx({ ko: "샘플 제공 여부", en: "Sample availability", ja: "サンプル提供の可否" })} value={sample} onChange={(v) => { setSample(v); clear("ob-p-sample"); }} options={[{ value: "YES", label: tx({ ko: "가능", en: "Available", ja: "可能" }) }, { value: "NO", label: tx({ ko: "불가", en: "Unavailable", ja: "不可" }) }]} />
            </FieldShell>
            <FieldShell label={tx({ ko: "소량 시험 주문", en: "Small trial orders", ja: "少量試験注文" })} tag="optional" hint={tx({ ko: "샘플과 일반 주문 수량은 별개입니다. 모르면 비워 두세요.", en: "Separate from samples and regular orders. Leave blank if undecided.", ja: "サンプルや通常注文とは別です。未定なら空欄で構いません。" })}>
              <Segmented label={tx({ ko: "소량 시험 주문", en: "Small trial orders", ja: "少量試験注文" })} value={trialSupply} onChange={setTrialSupply} options={[{ value: "AVAILABLE", label: tx({ ko: "가능", en: "Available", ja: "可能" }) }, { value: "NEGOTIABLE", label: tx({ ko: "수량 협의", en: "Negotiate", ja: "数量相談" }) }, { value: "UNAVAILABLE", label: tx({ ko: "불가", en: "Unavailable", ja: "不可" }) }]} />
            </FieldShell>
            {trialSupply === "AVAILABLE" && <FieldShell label={tx({ ko: "시험 주문 최소 수량", en: "Trial order minimum", ja: "試験注文の最小数量" })} htmlFor="ob-p-trial-min" tag="optional" error={errs["ob-p-trial-min"]}><QuantityInput id="ob-p-trial-min" value={trialMinimum} onChange={setTrialMinimum} min={1} step={10} unit={tx({ ko: "개", en: "units", ja: "個" })} /></FieldShell>}
          </div>
          <FieldShell label={tx({ ko: "거래 조건", en: "Trade terms", ja: "取引条件" })} tag="optional" hint={tx({ ko: "아직 정하지 않았다면 비워 두세요. 거래 조건은 상대와 협의할 수 있습니다.", en: "Leave blank if undecided. You can agree on terms with your partner later.", ja: "未定なら空欄のままにしてください。後から相談できます。" })}>
            <ChipMulti<Incoterm> label={tx({ ko: "거래 조건", en: "Trade terms", ja: "取引条件" })} value={incoterms} onChange={setIncoterms} options={(["EXW", "FOB", "CIF", "DDP", "DAP", "CFR"] as Incoterm[]).map((v) => ({ value: v, label: v }))} />
          </FieldShell>
        </Block>

        <section className="border-t border-border/80 py-10">
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="ob-more" className="group flex w-full flex-wrap items-center gap-x-3 gap-y-2 text-left">
            <span className="shrink-0 whitespace-nowrap text-[22px] font-semibold tracking-[-0.01em] text-deep">{tx({ ko: "추가 정보", en: "More details", ja: "追加情報" })}</span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[12px] font-medium leading-5 text-muted-foreground">{tx({ ko: "나중에 입력 가능", en: "Can add later", ja: "あとで入力可" })}</span>
            <span className="inline-flex h-10 max-sm:-ml-3 max-sm:w-full sm:ml-auto items-center gap-1.5 rounded-[10px] px-3 text-[15px] font-medium text-primary transition-colors group-hover:bg-porcelain">
              {more ? tx({ ko: "접기", en: "Hide", ja: "閉じる" }) : tx({ ko: "특징·성분·인증·카탈로그 추가", en: "Add features, ingredients, certificates, catalogue", ja: "特徴・成分・認証・カタログを追加" })}
              <ChevronDown className={cn("size-4 transition-transform duration-200", more && "rotate-180")} aria-hidden />
            </span>
          </button>
          <AnimatePresence initial={false}>
            {more && (
              <motion.div id="ob-more" key="more" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.28, ease: EASE_OBSIDIAN }} className="overflow-hidden">
                <div className="grid gap-7 pt-7">
                  <FieldShell label={tx({ ko: "제품 특징", en: "Product features", ja: "製品の特徴" })} tag="optional" aside={<span className="text-[13px] tabular-nums text-muted-foreground">{tx({ ko: `${features.length}개 선택`, en: `${features.length} selected`, ja: `${features.length}件選択` })}</span>}>
                    <ChipMulti label={tx({ ko: "제품 특징", en: "Product features", ja: "製品の特徴" })} options={featureOpts} value={features} onChange={setFeatures} />
                  </FieldShell>
                  <FieldShell label={tx({ ko: "주요 성분", en: "Key ingredients", ja: "主要成分" })} htmlFor="ob-p-ing" tag="optional" hint={tx({ ko: "입력 후 Enter. 영문 표기를 권장합니다.", en: "Press Enter after each. English (INCI) names work best.", ja: "入力後Enter。英語表記を推奨します。" })}>
                    <TagField id="ob-p-ing" value={ingredients} onChange={setIngredients} suggestions={INGREDIENTS} placeholder={tx({ ko: "성분 검색 또는 입력", en: "Search or type an ingredient", ja: "成分を検索または入力" })} />
                  </FieldShell>
                  <FieldShell label={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })} htmlFor="ob-p-cert" tag="optional">
                    <Combobox id="ob-p-cert" multiple allowCustom label={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })} value={certs} onChange={setCerts}
                      groups={[{ label: tx({ ko: "자주 쓰는 인증", en: "Common certifications", ja: "主な認証" }), items: CERTIFICATIONS.map((c) => ({ value: c, label: c })) }]}
                      placeholder={tx({ ko: "인증 검색·선택", en: "Search and choose", ja: "認証を検索・選択" })} searchPlaceholder={tx({ ko: "예: CPNP, Vegan", en: "e.g. CPNP, Vegan", ja: "例：CPNP" })} />
                  </FieldShell>
                  <FieldShell label={tx({ ko: "제품 카탈로그", en: "Product catalogue", ja: "製品カタログ" })} tag="optional" hint={tx({ ko: "브랜드 전체에 하나씩 저장되며, 미팅이 확정된 바이어가 내려받을 수 있습니다.", en: "One per brand. Buyers with a confirmed meeting can download it.", ja: "ブランドごとに1つ保存されます。" })}>
                    <DocUploader value={catalog} onChange={setCatalog} label={tx({ ko: "카탈로그 파일을 올려 주세요", en: "Upload your catalogue", ja: "カタログをアップロード" })} />
                  </FieldShell>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} form={!blankNew || existing.length === 0}
        primary={blankNew && existing.length > 0 ? tx({ ko: "다음 단계로", en: "Continue", ja: "次のステップへ" }) : tx({ ko: "저장하고 다음", en: "Save and continue", ja: "保存して次へ" })}
        onPrimary={blankNew && existing.length > 0 ? () => api.next() : undefined}
        secondarySubmit={!blankNew ? { label: tx({ ko: "저장하고 추가", en: "Save and add another", ja: "保存して追加" }), name: "productAction", value: "another", testId: "onboarding-add-product" } : undefined}
        onSkip={blankNew && existing.length > 0 ? undefined : () => api.next(existing.length === 0)} />
    </form>
  );
}

type Draft = { name: string; nameEn?: string; brand: string; category?: ProductCategory; images: FileRef[]; volume: string; moq?: number; unitPrice: number | null; priceNegotiable: boolean; currency: Currency; certifications: string[]; keyIngredients: string[]; differentiators: string[]; leadTimeDays?: number };
/**
 * Catalogue-page preview on the black panel: a large photo, calm white type, a hairline spec table.
 * Before a photo exists it shows a clearly labelled sample bottle; the brand's own photo replaces it in its real colours.
 * Typing only changes text nodes — the photo keeps its key, so nothing re-enters while the user types.
 */
function CatalogPreview({ p, logo, lang: L, tx }: { p: Draft; logo?: string | null; lang: string; tx: Tx }) {
  const title = L === "ko" ? p.name : p.nameEn || p.name;
  const second = L === "ko" ? p.nameEn : "";
  const img = p.images[0]?.url;
  const rows = [
    { k: tx({ ko: "용량", en: "Size", ja: "容量" }), v: p.volume },
    { k: "MOQ", v: p.moq ? `${p.moq.toLocaleString()} ${tx({ ko: "개", en: "units", ja: "個" })}` : "" },
    { k: tx({ ko: "공급 단가", en: "Unit price", ja: "単価" }), v: p.unitPrice != null ? `${p.currency} ${p.unitPrice.toFixed(2)}` : tx({ ko: "가격 협의", en: "On request", ja: "応相談" }) },
    { k: tx({ ko: "생산·출고", en: "Lead time", ja: "リードタイム" }), v: p.leadTimeDays ? tx({ ko: `${p.leadTimeDays}일`, en: `${p.leadTimeDays} days`, ja: `${p.leadTimeDays}日` }) : "" },
  ];
  const chips = [...p.differentiators.slice(0, 4), ...p.certifications.slice(0, 3)];
  return (
    <article data-testid="product-preview">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-absolute lg:aspect-auto lg:h-[min(46vh,520px)]">
        {img
          ? <RawImg key={img.slice(-40)} src={img} alt="" className="img-fade absolute inset-0 size-full object-cover" />
          : <div className="flex size-full items-center justify-center border border-dashed border-white/25 px-8 text-center text-[15px] text-muted-foreground">{tx({ ko: "제품 사진을 올리면 여기에 표시됩니다.", en: "Your product photo will appear here.", ja: "製品写真をアップロードするとここに表示されます。" })}</div>}
      </div>
      <div className="pt-7">
        <div className="flex items-center gap-2.5">
          <Initial name={p.brand} src={logo} className="size-6 rounded-[5px] text-[11px]" />
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{p.brand}</p>
          {p.category && <p className="ml-auto text-[13px] text-muted-foreground">{tx(CATEGORY_LABELS[p.category])}</p>}
        </div>
        <h3 className="mt-4 text-[28px] font-semibold leading-[1.12] tracking-[-0.025em] text-foreground xl:text-[32px]">{title}</h3>
        {second && <p className="mt-1.5 text-[15px] text-muted-foreground">{second}</p>}
        {chips.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-1.5" aria-label={tx({ ko: "특징·인증", en: "Features and certificates", ja: "特徴・認証" })}>
            {chips.map((x) => <li key={x} className="rounded-full border border-black-border px-3 py-1 text-[13px] text-foreground">{x}</li>)}
          </ul>
        )}
        <dl className="mt-7 grid grid-cols-2 gap-x-6 border-t border-black-border">
          {rows.map((r) => <div key={r.k} className="border-b border-black-border py-3.5"><dt className="text-[12px] uppercase tracking-[0.08em] text-muted-foreground">{r.k}</dt><dd className="mt-1 text-[16px] font-medium tabular-nums text-foreground">{r.v || "—"}</dd></div>)}
        </dl>
        {p.keyIngredients.length > 0 && <p className="mt-5 text-[14px] leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">{tx({ ko: "주요 성분", en: "Key ingredients", ja: "主要成分" })}</span> · {p.keyIngredients.slice(0, 5).join(", ")}</p>}
      </div>
    </article>
  );
}

// ── 3. Partner preferences (also the "Buyer criteria" edit page) ──
const BUYER_TYPE_ICONS: Record<BuyerType, React.ComponentType<{ className?: string }>> = { IMPORTER: Ship, DISTRIBUTOR: Warehouse, WHOLESALER: Boxes, RETAILER: Store, ECOMMERCE: ShoppingCart, AGENT: Handshake };
const CHANNEL_ICONS: Partial<Record<Channel, React.ComponentType<{ className?: string }>>> = { ONLINE_MARKETPLACE: Globe2, OWN_ECOMMERCE: ShoppingCart, OFFLINE_RETAIL: Store, DRUGSTORE: Package, DEPARTMENT_STORE: Building2, DUTY_FREE: Tag, WHOLESALE: Boxes, SALON_SPA: Star, SOCIAL_COMMERCE: Handshake };
const BUYER_TYPE_BODY: Record<BuyerType, { ko: string; en: string; ja: string }> = {
  IMPORTER: { ko: "직접 수입·통관을 맡습니다", en: "Imports and clears customs", ja: "輸入・通関を担当" },
  DISTRIBUTOR: { ko: "여러 매장에 공급합니다", en: "Supplies many stores", ja: "多店舗へ供給" },
  WHOLESALER: { ko: "대량으로 사서 도매합니다", en: "Buys in bulk to resell", ja: "大量仕入れ・卸売" },
  RETAILER: { ko: "자체 매장에서 판매합니다", en: "Sells in its own stores", ja: "自社店舗で販売" },
  ECOMMERCE: { ko: "온라인으로 판매합니다", en: "Sells online", ja: "オンライン販売" },
  AGENT: { ko: "거래를 연결하고 수수료를 받습니다", en: "Brokers deals for a fee", ja: "取引を仲介" },
};

/** Multi-select cards with a "No preference" card that stands for an empty list. */
function AnyCards<T extends string>({ label, all, value, onChange, labels, icons, bodies, tx, columns = 3, compact }: { label: string; all: T[]; value: T[]; onChange: (v: T[]) => void; labels: Record<T, { ko: string; en: string }>; icons: Partial<Record<T, React.ComponentType<{ className?: string }>>>; bodies?: Partial<Record<T, { ko: string; en: string; ja: string }>>; tx: Tx; columns?: 3 | 4; compact?: boolean }) {
  const shown = (value.length ? value : ["ANY"]) as (T | "ANY")[];
  const opts = [{ value: "ANY" as const, title: tx({ ko: "제한 없음", en: "No preference", ja: "制限なし" }), body: compact ? undefined : tx({ ko: "모든 유형을 추천받습니다", en: "Recommend all types", ja: "すべて推薦" }), icon: Any }, ...all.map((v) => ({ value: v, title: tx(labels[v]), body: bodies?.[v] ? tx(bodies[v]!) : undefined, icon: icons[v] }))];
  return <ChoiceCards<T | "ANY"> multiple compact={compact} label={label} columns={columns} options={opts} value={shown} onChange={(v) => onChange(v.includes("ANY") && !shown.includes("ANY") ? [] : (v.filter((x) => x !== "ANY") as T[]))} />;
}

export function SellerStrategy({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const update = useMutate("companies.update", { silent: true });
  const buyers = useOp("buyers.list");
  const [countries, setCountries] = React.useState<string[]>(company.targetCountries);
  const [types, setTypes] = React.useState<BuyerType[]>(company.preferredBuyerTypes ?? []);
  const [channels, setChannels] = React.useState<Channel[]>(company.targetChannels);
  const [categories, setCategories] = React.useState<ProductCategory[]>(company.productCategories);
  const [certs, setCerts] = React.useState<string[]>(company.certifications);
  const [capacity, setCapacity] = React.useState(company.monthlyCapacityUnits?.toString() ?? "");
  const [moqFlex, setMoqFlex] = React.useState<"YES" | "NO" | null>(company.moqNegotiable == null ? null : company.moqNegotiable ? "YES" : "NO");
  const [sample, setSample] = React.useState<"YES" | "NO" | null>(company.sampleAvailable == null ? null : company.sampleAvailable ? "YES" : "NO");
  useStepDraft(api, { countries, types, channels, categories, certs, capacity, moqFlex, sample }, (d) => {
    if (Array.isArray(d.countries)) setCountries(d.countries as string[]);
    if (Array.isArray(d.types)) setTypes(d.types as BuyerType[]);
    if (Array.isArray(d.channels)) setChannels(d.channels as Channel[]);
    if (Array.isArray(d.categories)) setCategories(d.categories as ProductCategory[]);
    if (Array.isArray(d.certs)) setCerts(d.certs as string[]);
    if (typeof d.capacity === "string") setCapacity(d.capacity);
    if (d.moqFlex === "YES" || d.moqFlex === "NO") setMoqFlex(d.moqFlex);
    if (d.sample === "YES" || d.sample === "NO") setSample(d.sample);
  });
  const [error, setError] = React.useState("");
  const [countryErr, setCountryErr] = React.useState("");
  const submit = async () => {
    setError("");
    if (!countries.length) { setCountryErr(tx({ ko: "진출하고 싶은 나라를 한 곳 이상 골라 주세요. 바이어 추천의 기준이 됩니다.", en: "Choose at least one country — recommendations start from here.", ja: "国を1つ以上選んでください。" })); document.getElementById("ob-countries-anchor")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    try {
      await update.mutateAsync({ ...companyToInput(company), id: company.id, targetCountries: countries, preferredBuyerTypes: types, targetChannels: channels, productCategories: categories, certifications: certs, monthlyCapacityUnits: num(capacity), moqNegotiable: moqFlex == null ? null : moqFlex === "YES", sampleAvailable: sample == null ? null : sample === "YES" });
      await api.next();
    } catch (err) { setError(errText(tx, err)); }
  };
  // "Recommend" = countries where approved buyers that take our categories are actually registered (real data only).
  const suggested = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of buyers.data ?? []) {
      if (b.approvalStatus !== "APPROVED" || b.country === "KR") continue;
      if (categories.length && b.preferredCategories.length && !b.preferredCategories.some((c) => categories.includes(c))) continue;
      counts.set(b.country, (counts.get(b.country) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c]) => c);
  }, [buyers.data, categories]);
  const L = lang(tx);
  const yesNo = [{ value: "YES" as const, label: tx({ ko: "가능", en: "Yes", ja: "可能" }) }, { value: "NO" as const, label: tx({ ko: "어려움", en: "No", ja: "難しい" }) }];
  const none = tx({ ko: "제한 없음", en: "No preference", ja: "制限なし" });
  const newOnes = suggested.filter((c) => !countries.includes(c));

  return (
    <form id={api.formId} onSubmit={submitWith(api, submit)} noValidate>
      <Split scene="sellerMarket" aside={
        <Aside title={tx({ ko: "매칭 프로필", en: "Your matching profile", ja: "マッチングプロフィール" })}>
          <div data-testid="strategy-summary">
            <p className="text-[13px] text-muted-foreground">{tx({ ko: "희망 시장", en: "Target markets", ja: "希望市場" })} · <span className="text-foreground">{tx({ ko: "꼭 맞아야 하는 조건", en: "must match", ja: "必須" })}</span></p>
            <p className="mt-3 min-h-[2.4em] text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground xl:text-[30px]">
              {countries.length ? countries.slice(0, 6).map((c) => countryName(c, L)).join(" · ") + (countries.length > 6 ? ` +${countries.length - 6}` : "") : <span className="text-subtle-foreground">{tx({ ko: "아직 고르지 않음", en: "Not chosen yet", ja: "未選択" })}</span>}
            </p>
            <p className="mt-8 text-[13px] text-muted-foreground">{tx({ ko: "맞으면 좋은 조건", en: "Nice to match", ja: "希望条件" })}</p>
            <div className="mt-3 border-t border-black-border pt-3">
              <SummaryRow label={tx({ ko: "바이어 유형", en: "Buyer types", ja: "バイヤー種類" })} values={types.map((t) => tx(BUYER_TYPE_LABELS[t]))} empty={none} />
              <SummaryRow label={tx({ ko: "유통 채널", en: "Channels", ja: "チャネル" })} values={channels.map((c) => tx(CHANNEL_LABELS[c]))} empty={none} />
              <SummaryRow label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} values={categories.map((c) => tx(CATEGORY_LABELS[c]))} empty={none} />
            </div>
          </div>
          <UsageNotes title={tx({ ko: "이 조건은 이렇게 쓰입니다", en: "How we use this", ja: "条件の使われ方" })} items={[
            { k: tx({ ko: "꼭 맞아야 하는 조건", en: "Must match", ja: "必須条件" }), v: tx({ ko: "고른 나라의 바이어만 추천합니다.", en: "Only buyers in these countries are recommended.", ja: "選んだ国のバイヤーのみ推薦します。" }) },
            { k: tx({ ko: "맞으면 좋은 조건", en: "Nice to match", ja: "希望条件" }), v: tx({ ko: "맞는 바이어를 먼저 보여 주고, 다르면 확인할 점으로 알려 드립니다.", en: "Matching buyers come first; differences are shown as things to check.", ja: "合うバイヤーを先に表示し、違いは確認点として示します。" }) },
            { k: tx({ ko: "언제든 수정", en: "Change any time", ja: "いつでも変更" }), v: tx({ ko: "설정의 '바이어 조건'에서 고칠 수 있습니다.", en: "Edit under 'Buyer Criteria'.", ja: "「バイヤー条件」で変更できます。" }) },
          ]} />
        </Aside>
      }>
        <DemoFill api={api} onFill={() => { setCountries(["JP", "SG", "US"]); setTypes(["DISTRIBUTOR", "IMPORTER"]); setChannels(["DRUGSTORE", "ONLINE_MARKETPLACE"]); if (!categories.length) setCategories(["SKINCARE"]); setCountryErr(""); }} />
        <Block required title={tx({ ko: "진출하고 싶은 국가", en: "Where do you want to sell?", ja: "進出したい国" })} description={tx({ ko: "여러 나라를 고를 수 있습니다. 고른 나라의 바이어만 추천합니다.", en: "Pick as many as you like. Only buyers in these countries are recommended.", ja: "複数選択できます。" })}>
          <span id="ob-countries-anchor" />
          <CountryPicker label={tx({ ko: "진출 국가", en: "Target countries", ja: "進出国" })} value={countries} onChange={(v) => { setCountries(v); if (v.length) setCountryErr(""); }} testId="ob-countries"
            toolbar={
              <button type="button" disabled={!newOnes.length} onClick={() => { setCountries([...countries, ...newOnes]); setCountryErr(""); }} title={newOnes.length ? newOnes.map((c) => countryName(c, L)).join(", ") : undefined}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-mist bg-card px-3 text-[14px] font-medium text-primary transition-[background-color,border-color,transform] hover:border-silver hover:bg-selected active:scale-[0.98] disabled:border-border disabled:text-subtle-foreground disabled:hover:bg-card">
                <Sparkles className="size-4" aria-hidden />{tx({ ko: "추천받기", en: "Suggest", ja: "おすすめ" })}
              </button>
            } />
          <p className="mt-2.5 text-[14px] text-muted-foreground">{suggested.length
            ? tx({ ko: `'추천받기'는 내 제품 종류를 찾는 바이어가 실제로 많이 등록된 나라(${suggested.map((c) => countryName(c, L)).join(", ")})를 더합니다.`, en: `'Suggest' adds countries where buyers for your categories are actually registered (${suggested.map((c) => countryName(c, L)).join(", ")}).`, ja: `「おすすめ」は実際に登録されたバイヤーが多い国を追加します（${suggested.map((c) => countryName(c, L)).join(", ")}）。` })
            : tx({ ko: "등록된 바이어가 늘면 '추천받기'로 나라를 제안해 드립니다.", en: "'Suggest' will propose countries as more buyers register.", ja: "バイヤーが増えると「おすすめ」で国を提案します。" })}</p>
          <AnimatePresence>{countryErr && <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 flex items-center gap-1.5 text-[14px] text-danger"><AlertCircle className="size-4" aria-hidden />{countryErr}</motion.p>}</AnimatePresence>
        </Block>
        <Block title={tx({ ko: "만나고 싶은 바이어 유형", en: "Buyer types you want to meet", ja: "会いたいバイヤー" })} tag={tx({ ko: "선호 조건", en: "Preferred", ja: "希望条件" })}>
          <AnyCards label={tx({ ko: "바이어 유형", en: "Buyer types", ja: "バイヤー種類" })} all={Object.keys(BUYER_TYPE_LABELS) as BuyerType[]} value={types} onChange={setTypes} labels={BUYER_TYPE_LABELS} icons={BUYER_TYPE_ICONS} bodies={BUYER_TYPE_BODY} tx={tx} columns={3} />
        </Block>
        <Block title={tx({ ko: "원하는 유통 채널", en: "Channels you want", ja: "希望チャネル" })} tag={tx({ ko: "선호 조건", en: "Preferred", ja: "希望条件" })} description={tx({ ko: "바이어 유형과 따로 저장됩니다. 예: 유통사 + 드럭스토어 채널", en: "Saved separately from buyer type — e.g. distributor + drugstore channel.", ja: "バイヤー種類とは別に保存されます。" })}>
          <AnyCards compact label={tx({ ko: "유통 채널", en: "Channels", ja: "チャネル" })} all={Object.keys(CHANNEL_LABELS) as Channel[]} value={channels} onChange={setChannels} labels={CHANNEL_LABELS} icons={CHANNEL_ICONS} tx={tx} columns={3} />
        </Block>
        <Block title={tx({ ko: "취급 제품 종류", en: "Your product categories", ja: "取扱製品" })} tag={tx({ ko: "선호 조건", en: "Preferred", ja: "希望条件" })}>
          <ChipMulti label={tx({ ko: "제품 종류", en: "Categories", ja: "カテゴリー" })} value={categories} onChange={setCategories} options={options(CATEGORY_LABELS, tx)} />
        </Block>
        <Block later title={tx({ ko: "공급 조건", en: "Supply terms", ja: "供給条件" })} description={tx({ ko: "바이어의 주문 규모와 맞는지 확인할 때 씁니다.", en: "Used to check against buyers' order sizes.", ja: "バイヤーの注文規模との照合に使います。" })}>
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto_auto]">
            <FieldShell label={tx({ ko: "월 생산 가능 수량", en: "Monthly capacity", ja: "月間生産可能数" })} htmlFor="ob-cap" tag="optional">
              <QuantityInput id="ob-cap" value={capacity} onChange={setCapacity} min={0} step={1000} unit={tx({ ko: "개", en: "units", ja: "個" })} placeholder="10000" />
            </FieldShell>
            <FieldShell label={tx({ ko: "MOQ 조정", en: "MOQ flexible", ja: "MOQ調整" })} tag="optional"><Segmented label={tx({ ko: "MOQ 조정", en: "MOQ flexible", ja: "MOQ調整" })} value={moqFlex} onChange={setMoqFlex} options={yesNo} /></FieldShell>
            <FieldShell label={tx({ ko: "샘플 제공", en: "Samples", ja: "サンプル" })} tag="optional"><Segmented label={tx({ ko: "샘플 제공", en: "Samples", ja: "サンプル" })} value={sample} onChange={setSample} options={yesNo} /></FieldShell>
          </div>
        </Block>
        <Block later title={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })}>
          <Combobox id="ob-certs" multiple allowCustom label={tx({ ko: "보유 인증", en: "Certifications", ja: "保有認証" })} value={certs} onChange={setCerts}
            groups={[{ label: tx({ ko: "자주 쓰는 인증", en: "Common certifications", ja: "主な認証" }), items: CERTIFICATIONS.map((c) => ({ value: c, label: c })) }]}
            placeholder={tx({ ko: "인증 검색·선택", en: "Search and choose", ja: "認証を検索・選択" })} searchPlaceholder={tx({ ko: "예: CPNP, Vegan", en: "e.g. CPNP, Vegan", ja: "例：CPNP" })} />
        </Block>
        <ErrorLine text={error} />
      </Split>
      <Actions api={api} form primary={tx({ ko: "저장하고 바이어 찾기", en: "Save and find buyers", ja: "保存してバイヤーを探す" })} hint={countries.length === 0 ? tx({ ko: "진출 국가를 하나 이상 골라 주세요.", en: "Choose at least one country.", ja: "国を1つ以上選んでください。" }) : undefined} />
    </form>
  );
}

// ── 4. AI buyer discovery ────────────────────────────────────
export function SellerDiscovery({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  return (
    <div className="space-y-6">
      {company.approvalStatus !== "APPROVED" && <PendingNote tx={tx} />}
      <BuyerExplorer companyId={company.id} onPrepareMeeting={(id) => { api.setTarget?.(id); void api.next(); }} />
      <Actions api={api} primary={tx({ ko: "다음: 미팅 준비", en: "Next: prepare a meeting", ja: "次へ：商談準備" })} hint={tx({ ko: "마음에 드는 바이어는 저장해 두세요. 저장한 바이어는 언제든 다시 볼 수 있습니다.", en: "Save buyers you like — find them again under 'Saved buyers'.", ja: "気になるバイヤーは保存しておきましょう。" })} />
    </div>
  );
}

// ── 5. First meeting ─────────────────────────────────────────
export function SellerMeeting({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const saved = useOp("saved.list");
  const matches = useOp("matches.buyers", { companyId: company.id });
  const buyers = useOp("buyers.list");
  if (saved.isLoading || matches.isLoading || buyers.isLoading) return <LoadingRows rows={6} />;
  const byId = new Map((buyers.data ?? []).map((b) => [b.id, b]));
  const ids = [...new Set([...(api.target ? [api.target] : []), ...(saved.data ?? []).filter((s) => s.kind === "BUYER").map((s) => s.targetId), ...(matches.data ?? []).filter((m) => m.eligible).map((m) => m.buyerId)])]
    .filter((id) => { const b = byId.get(id); return b && b.acceptingMeetings && b.approvalStatus === "APPROVED"; });
  const target = ids[0];
  if (!target) return (
    <div className="space-y-6">
      <EmptyState title={tx({ ko: "지금 미팅을 요청할 수 있는 바이어가 없습니다", en: "No buyers to request right now", ja: "現在リクエストできるバイヤーはいません" })} description={tx({ ko: "나중에 '바이어 탐색'에서 언제든 요청할 수 있습니다.", en: "You can request one any time from 'Discover buyers'.", ja: "あとで「バイヤー探索」から依頼できます。" })} />
      <Actions api={api} onSkip={() => api.next(true)} />
    </div>
  );
  return (
    <div>
      <div className="mb-8 h-[360px] overflow-hidden rounded-[16px] sm:h-[420px]"><BrandPanel scene="meeting" compact /></div>
      <MeetingComposer key={target} side="EXPORTER" companyId={company.id} buyerId={target}
        candidates={ids.slice(0, 12).map((id) => ({ id, name: byId.get(id)!.companyName }))}
        onChangeTarget={(id) => api.setTarget?.(id)} onSent={() => void api.next()} />
      <Actions api={api} onSkip={() => api.next(true)} hint={tx({ ko: "지금 보내지 않아도 됩니다. 나중에 바이어 상세 화면에서 요청할 수 있습니다.", en: "No need to send now — you can request from any buyer's page later.", ja: "今送らなくても大丈夫です。" })} />
    </div>
  );
}

// ── 6. Done ──────────────────────────────────────────────────
export function SellerDone({ api, company }: { api: StepApi; company: Company }) {
  const { tx } = api;
  const products = useOp("products.list", { companyId: company.id });
  const saved = useOp("saved.list");
  const meetings = useOp("meetings.list");
  const L = lang(tx);
  const savedN = (saved.data ?? []).filter((s) => s.kind === "BUYER").length;
  const mine = (meetings.data ?? []).filter((m) => m.companyId === company.id);
  const items = [
    { key: "company", ok: true, title: tx({ ko: "브랜드 프로필", en: "Brand profile", ja: "ブランドプロフィール" }), body: company.approvalStatus === "APPROVED" ? tx({ ko: "바이어에게 공개 중", en: "Visible to buyers", ja: "バイヤーに公開中" }) : tx({ ko: "운영팀 확인 중 · 확인 후 바이어에게 공개", en: "Under review · shown to buyers once approved", ja: "運営チーム確認中" }), href: "/app/company" },
    { key: "products", ok: (products.data ?? []).length > 0, title: tx({ ko: "제품", en: "Products", ja: "製品" }), body: (products.data ?? []).length ? tx({ ko: `${products.data!.length}개 등록`, en: `${products.data!.length} listed`, ja: `${products.data!.length}件登録` }) : tx({ ko: "아직 없음", en: "None yet", ja: "まだありません" }), href: "/app/products" },
    { key: "preferences", ok: company.targetCountries.length > 0, title: tx({ ko: "바이어 조건", en: "Buyer conditions", ja: "バイヤー条件" }), body: company.targetCountries.length ? company.targetCountries.slice(0, 4).map((c) => countryName(c, L)).join(", ") + (company.targetCountries.length > 4 ? ` +${company.targetCountries.length - 4}` : "") : tx({ ko: "아직 없음", en: "Not set", ja: "未設定" }), href: "/app/preferences" },
    { key: "saved", ok: savedN > 0, title: tx({ ko: "저장한 바이어", en: "Saved buyers", ja: "保存したバイヤー" }), body: savedN ? tx({ ko: `${savedN}곳`, en: `${savedN} saved`, ja: `${savedN}社` }) : tx({ ko: "아직 없음", en: "None yet", ja: "まだありません" }), href: "/app/saved" },
    { key: "meeting", ok: mine.length > 0, title: tx({ ko: "미팅 요청", en: "Meeting requests", ja: "商談リクエスト" }), body: mine.length ? tx({ ko: `${mine.length}건 · 상대의 답을 기다리는 중`, en: `${mine.length} · waiting for a reply`, ja: `${mine.length}件 · 返答待ち` }) : tx({ ko: "보내지 않음 · 언제든 요청할 수 있습니다", en: "Not sent · request any time", ja: "未送信" }), href: "/app/buyers" },
  ];
  return <DoneView api={api} items={items} name={company.brandName} logo={company.logoUrl} scene="sellerDone" loading={products.isLoading || saved.isLoading || meetings.isLoading} />;
}

/** Shared last step: what is really set up, with a way back to each part. */
export function DoneView({ api, items, name, logo, scene, loading }: { api: StepApi; items: { key: string; ok: boolean; title: string; body: string; href: string }[]; name: string; logo?: string | null; scene: "sellerDone" | "buyerDone"; loading?: boolean }) {
  const { tx } = api;
  const { actor } = useSession();
  const done = items.filter((it) => it.ok).length;
  const nextItem = items.find((it) => !it.ok);
  return (
    <div className="grid overflow-hidden rounded-[20px] border bg-card shadow-[var(--shadow-soft)] lg:grid-cols-[minmax(0,1fr)_440px]">
      <div className="p-6 sm:p-10">
        <div className="flex items-center gap-4">
          <Initial name={name} src={logo} className="size-14 text-xl" />
          <div>
            <p className="text-[14px] text-muted-foreground">{actor?.name}</p>
            <p className="text-[20px] font-semibold">{name}</p>
          </div>
        </div>
        {!loading && <p className="mt-8 rounded-[12px] border bg-porcelain px-5 py-4 text-[15px] font-medium">{nextItem ? tx({ ko: `다음에 할 일: ${nextItem.title}`, en: `Suggested next: ${nextItem.title}`, ja: `次に行うこと：${nextItem.title}` }) : tx({ ko: "다음에 할 일: 워크스페이스에서 파트너 살펴보기", en: "Suggested next: explore partners in your workspace", ja: "次に行うこと：ワークスペースでパートナーを探す" })}</p>}
        {loading ? <div className="mt-8"><LoadingRows rows={5} /></div> : (
          <ul className="mt-8 divide-y overflow-hidden rounded-[14px] border bg-card" data-testid="onboarding-summary">
            {items.map((it, i) => (
              <motion.li key={it.key} className="flex items-center gap-4 px-5 py-4" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.12 + i * 0.06, ease: EASE_OBSIDIAN }}>
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", it.ok ? "bg-primary text-primary-foreground" : "border bg-background text-subtle-foreground")} aria-hidden>{it.ok ? <Check className="size-4" strokeWidth={2.5} /> : <span className="size-1.5 rounded-full bg-current" />}</span>
                <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">{it.title}</p><p className="truncate text-[14px] text-muted-foreground">{it.body}</p></div>
                <Button variant="ghost" size="sm" disabled={api.busy} onClick={() => void api.run?.(() => api.next(false, it.href))}>{it.ok ? tx({ ko: "보기", en: "View", ja: "表示" }) : tx({ ko: "지금 하기", en: "Do it now", ja: "今すぐ" })}</Button>
              </motion.li>
            ))}
          </ul>
        )}
        <p className="mt-5 text-[14px] text-muted-foreground">{tx({ ko: "입력한 정보는 모두 계정에 저장되었고 언제든 고칠 수 있습니다.", en: "Everything is saved to your account and can be changed any time.", ja: "入力内容はすべて保存され、いつでも変更できます。" })}</p>
        <Actions api={api} primary={tx({ ko: "내 워크스페이스 시작하기", en: "Open my workspace", ja: "ワークスペースを開く" })} primaryTestId="onboarding-finish" />
      </div>
      <div className="hidden lg:block"><BrandPanel scene={scene} compact><p className="text-[15px] text-muted-foreground">{tx({ ko: `준비된 항목 ${loading ? "–" : done}/${items.length}`, en: `${loading ? "–" : done}/${items.length} items ready`, ja: `準備済み ${loading ? "–" : done}/${items.length}` })}</p></BrandPanel></div>
    </div>
  );
}
