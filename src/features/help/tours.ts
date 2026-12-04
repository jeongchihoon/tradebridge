/**
 * Visual how-to "tours": real screenshots of the app, one short caption per step, with the button to press
 * highlighted. Screenshots and button positions are produced by `npm run guides:capture`
 * (scripts/guides/capture.spec.ts) into public/guides/tours/<id>/<locale>.json + images.
 * Captions live here so wording can change without re-capturing. Keep each caption to one short line.
 */
import type { Role } from "@/types/domain";
import type { Localized } from "@/i18n/locales";

export interface TourDef {
  id: string;
  roles: Role[];
  /** Guide in guides.ts this tour illustrates (its page shows the tour). */
  guideId: string;
  title: Localized;
  /** One caption per captured step, same order as the capture script. */
  steps: Localized[];
  /** Screen languages captured. Others fall back to English. */
  locales: ("ko" | "en" | "ja")[];
}

export const TOURS: TourDef[] = [
  {
    id: "add-product", roles: ["EXPORTER"], guideId: "product", locales: ["ko", "en"],
    title: { ko: "제품 등록하기", en: "Add a product", ja: "製品を登録する" },
    steps: [
      { ko: "'제품 등록'을 누릅니다", en: "Press 'Add product'", ja: "「製品を追加」を押します" },
      { ko: "제품 이름을 입력합니다", en: "Enter the product name", ja: "製品名を入力します" },
      { ko: "단가와 최소 수량을 입력합니다", en: "Add unit price and MOQ", ja: "単価とMOQを入力します" },
      { ko: "'저장'을 누르면 끝", en: "Press 'Save' to finish", ja: "「保存」を押して完了" },
      { ko: "목록에 바로 표시됩니다", en: "It shows up in your list", ja: "一覧にすぐ表示されます" },
    ],
  },
  {
    id: "request-meeting", roles: ["EXPORTER"], guideId: "request", locales: ["ko", "en"],
    title: { ko: "바이어에게 미팅 요청", en: "Request a meeting", ja: "バイヤーに商談を依頼" },
    steps: [
      { ko: "조건이 맞는 바이어가 위에 표시됩니다", en: "Best-fit buyers come first", ja: "相性の良いバイヤーが上に表示されます" },
      { ko: "'미팅 요청'을 누릅니다", en: "Press 'Request meeting'", ja: "「商談を依頼」を押します" },
      { ko: "가능한 시간을 고릅니다", en: "Pick times that work", ja: "都合の良い時間を選びます" },
      { ko: "한 줄 메시지 후 '요청 보내기'", en: "Add a line, then 'Send request'", ja: "ひとこと書いて「依頼を送信」" },
    ],
  },
  {
    id: "answer-request", roles: ["BUYER"], guideId: "respond", locales: ["ko", "en", "ja"],
    title: { ko: "미팅 요청에 답하기", en: "Answer a meeting request", ja: "商談依頼に返信する" },
    steps: [
      { ko: "받은 요청을 엽니다", en: "Open the request", ja: "届いた依頼を開きます" },
      { ko: "되는 시간에 '수락'", en: "Press 'Accept' on a time", ja: "都合の良い時間で「承諾」" },
      { ko: "'일정 확정'을 누릅니다", en: "Press 'Confirm schedule'", ja: "「日程を確定」を押します" },
      { ko: "'동의하기'를 누릅니다", en: "Press 'Agree'", ja: "「同意する」を押します" },
    ],
  },
  {
    id: "join-meeting", roles: ["EXPORTER", "BUYER"], guideId: "meeting-room", locales: ["ko", "en", "ja"],
    title: { ko: "통역 화상회의 참여", en: "Join an interpreted meeting", ja: "通訳つき商談に参加" },
    steps: [
      { ko: "카메라와 마이크를 확인합니다", en: "Check camera and mic", ja: "カメラとマイクを確認します" },
      { ko: "'회의 입장'을 누릅니다", en: "Press 'Join meeting'", ja: "「商談に参加」を押します" },
      { ko: "'AI 통역'을 켭니다", en: "Turn on 'AI interpreter'", ja: "「AI通訳」をオンにします" },
      { ko: "상대 말이 자막과 음성으로 번역됩니다", en: "Their words arrive translated", ja: "相手の発言が翻訳されて届きます" },
      { ko: "숫자가 다르면 표시됩니다", en: "Number slips get flagged", ja: "数字の食い違いは表示されます" },
    ],
  },
  {
    id: "after-meeting", roles: ["EXPORTER", "BUYER"], guideId: "after-meeting", locales: ["ko", "en", "ja"],
    title: { ko: "회의록 확인과 승인", en: "Review and approve notes", ja: "議事録の確認と承認" },
    steps: [
      { ko: "'회의록 생성'을 누릅니다", en: "Press 'Generate notes'", ja: "「議事録を作成」を押します" },
      { ko: "AI가 정리한 내용을 확인합니다", en: "Read what AI summarized", ja: "AIがまとめた内容を確認します" },
      { ko: "맞으면 '승인'", en: "If correct, press 'Approve'", ja: "正しければ「承認」" },
    ],
  },
  {
    id: "request-quote", roles: ["BUYER"], guideId: "browse", locales: ["ko", "en", "ja"],
    title: { ko: "제품 보고 견적 요청", en: "Find a product and ask for a quote", ja: "製品を探して見積依頼" },
    steps: [
      { ko: "제품 목록을 봅니다", en: "Browse products", ja: "製品を探します" },
      { ko: "관심 있는 제품을 엽니다", en: "Open one you like", ja: "気になる製品を開きます" },
      { ko: "'견적 요청'을 누릅니다", en: "Press 'Request quote'", ja: "「見積を依頼」を押します" },
      { ko: "수량을 입력하고 보냅니다", en: "Enter quantity and send", ja: "数量を入力して送信" },
    ],
  },
];

export const toursFor = (role: Role) => TOURS.filter((t) => t.roles.includes(role) || role === "ADMIN");
export const tourForGuide = (guideId: string, role?: Role) => TOURS.find((t) => t.guideId === guideId && (!role || t.roles.includes(role) || role === "ADMIN"));

/** What the capture script writes per tour and locale. Coordinates are CSS pixels of the captured viewport. */
export interface TourManifest {
  width: number;
  height: number;
  steps: { img: string; box: { x: number; y: number; w: number; h: number } | null }[];
}
