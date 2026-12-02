import { CalendarCheck2, Languages, Video } from "lucide-react";

/**
 * Hero art for /buyer-meeting: a cosmetics still life drawn in SVG (no stock photos, no brands, ~4 KB) with a
 * product-style meeting card. The card is labelled as an example screen: it does not show a real buyer.
 * To use photography later, replace <StillLife /> with next/image (keep width/height to avoid layout shift).
 */
export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
      <div className="relative aspect-[5/5.4] overflow-hidden rounded-[28px] bg-lp-navy shadow-[0_40px_80px_-40px_rgba(14,27,47,0.55)] sm:aspect-[5/4.6] lg:aspect-[5/5.6]">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_55%_at_70%_20%,rgba(230,211,176,0.22),transparent_70%),radial-gradient(60%_50%_at_10%_100%,rgba(23,42,69,0.9),transparent)]" />
        <StillLife />
      </div>

      <figure className="relative z-10 mx-4 -mt-12 rounded-2xl border border-lp-line bg-lp-paper p-4 shadow-[0_24px_50px_-24px_rgba(14,27,47,0.45)] sm:absolute sm:-bottom-10 sm:left-6 sm:mx-0 sm:mt-0 sm:w-[290px] lg:-left-10">
        <figcaption className="sr-only">서비스 화면 예시: 바이어 미팅 일정 확정 알림</figcaption>
        <div aria-hidden className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lp-navy px-2.5 py-1 text-[12px] font-medium text-white"><CalendarCheck2 className="size-3.5" />미팅 일정 확정</span>
          <span className="text-[11px] tracking-wide text-lp-mute">화면 예시</span>
        </div>
        <p aria-hidden className="mt-3 text-[15px] font-semibold text-lp-ink">해외 바이어 비즈니스 미팅</p>
        <dl aria-hidden className="mt-2.5 space-y-1.5 text-[13px] text-lp-mute">
          <div className="flex items-center gap-2"><Video className="size-3.5 text-lp-gold" /><dt className="sr-only">방식</dt><dd>화상 미팅 · 45분</dd></div>
          <div className="flex items-center gap-2"><Languages className="size-3.5 text-lp-gold" /><dt className="sr-only">통역</dt><dd>한국어 ⇄ 영어 통역 지원</dd></div>
        </dl>
        <div aria-hidden className="mt-3 grid grid-cols-2 gap-2 border-t border-lp-line pt-3 text-[12px]">
          <div><p className="text-lp-mute">우리 회사</p><p className="mt-0.5 font-semibold text-lp-ink">오후 4:00 KST</p></div>
          <div><p className="text-lp-mute">바이어</p><p className="mt-0.5 font-semibold text-lp-ink">오후 3:00 현지</p></div>
        </div>
      </figure>
    </div>
  );
}

function StillLife() {
  return (
    <svg viewBox="0 0 500 540" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" role="img" aria-label="화장품 용기 정물 일러스트">
      <defs>
        <linearGradient id="lp-glass" x1="0" x2="1">
          <stop offset="0" stopColor="#c9b28c" />
          <stop offset="0.35" stopColor="#f1e6d2" />
          <stop offset="0.7" stopColor="#d8c3a0" />
          <stop offset="1" stopColor="#a88a5e" />
        </linearGradient>
        <linearGradient id="lp-ivory" x1="0" x2="1">
          <stop offset="0" stopColor="#d9d1c3" />
          <stop offset="0.4" stopColor="#fbf8f2" />
          <stop offset="1" stopColor="#cfc6b6" />
        </linearGradient>
        <linearGradient id="lp-goldmetal" x1="0" x2="1">
          <stop offset="0" stopColor="#8c6a3a" />
          <stop offset="0.45" stopColor="#e3c891" />
          <stop offset="1" stopColor="#8f6d3d" />
        </linearGradient>
        <linearGradient id="lp-navycap" x1="0" x2="1">
          <stop offset="0" stopColor="#0a1424" />
          <stop offset="0.45" stopColor="#2b4062" />
          <stop offset="1" stopColor="#0a1424" />
        </linearGradient>
        <linearGradient id="lp-plinth" x1="0" x2="1">
          <stop offset="0" stopColor="#1b2d49" />
          <stop offset="0.5" stopColor="#2a3f60" />
          <stop offset="1" stopColor="#15243b" />
        </linearGradient>
        <filter id="lp-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>

      {/* Globe meridians: the overseas side of the meeting */}
      <g fill="none" stroke="#e6d3b0" strokeOpacity="0.28" strokeWidth="1">
        <circle cx="330" cy="170" r="128" />
        <ellipse cx="330" cy="170" rx="56" ry="128" />
        <ellipse cx="330" cy="170" rx="98" ry="128" />
        <ellipse cx="330" cy="170" rx="128" ry="44" />
        <line x1="202" y1="170" x2="458" y2="170" />
      </g>
      <circle cx="402" cy="96" r="3.5" fill="#e6d3b0" />
      <circle cx="262" cy="214" r="3.5" fill="#e6d3b0" />
      <path d="M262 214 Q 320 120 402 96" fill="none" stroke="#e6d3b0" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="3 5" />

      {/* Plinth */}
      <ellipse cx="250" cy="470" rx="190" ry="26" fill="#050b16" opacity="0.45" filter="url(#lp-soft)" />
      <ellipse cx="250" cy="470" rx="180" ry="20" fill="#13223a" />
      <rect x="70" y="392" width="360" height="78" fill="url(#lp-plinth)" />
      <ellipse cx="250" cy="392" rx="180" ry="22" fill="#30476b" />
      <ellipse cx="250" cy="392" rx="180" ry="22" fill="none" stroke="#e6d3b0" strokeOpacity="0.35" />

      {/* Dropper serum bottle */}
      <ellipse cx="205" cy="392" rx="52" ry="9" fill="#050b16" opacity="0.5" filter="url(#lp-soft)" />
      <path d="M160 268 Q160 250 178 246 L232 246 Q250 250 250 268 L250 382 Q250 392 240 392 L170 392 Q160 392 160 382 Z" fill="url(#lp-glass)" />
      <rect x="168" y="270" width="8" height="104" rx="4" fill="#fff" opacity="0.35" />
      <rect x="183" y="300" width="44" height="54" rx="2" fill="#fbf8f2" opacity="0.85" />
      <rect x="191" y="314" width="28" height="2" fill="#a98450" />
      <rect x="195" y="322" width="20" height="1.5" fill="#a98450" opacity="0.6" />
      <rect x="185" y="226" width="40" height="22" rx="3" fill="url(#lp-goldmetal)" />
      <path d="M190 226 L190 196 Q190 160 205 160 Q220 160 220 196 L220 226 Z" fill="url(#lp-navycap)" />

      {/* Cream jar */}
      <ellipse cx="320" cy="394" rx="62" ry="10" fill="#050b16" opacity="0.5" filter="url(#lp-soft)" />
      <path d="M262 340 L262 380 Q262 394 320 394 Q378 394 378 380 L378 340 Z" fill="url(#lp-ivory)" />
      <ellipse cx="320" cy="340" rx="58" ry="10" fill="#efe8dc" />
      <path d="M266 314 L266 336 Q266 348 320 348 Q374 348 374 336 L374 314 Z" fill="url(#lp-goldmetal)" />
      <ellipse cx="320" cy="314" rx="54" ry="10" fill="#e9d3a6" />
      <ellipse cx="320" cy="314" rx="40" ry="6.5" fill="none" stroke="#8c6a3a" strokeOpacity="0.5" />

      {/* Slim tube lying on the plinth */}
      <g transform="rotate(-6 120 380)">
        <rect x="92" y="364" width="74" height="22" rx="4" fill="url(#lp-ivory)" />
        <rect x="80" y="366" width="14" height="18" rx="2" fill="url(#lp-goldmetal)" />
        <rect x="104" y="372" width="34" height="1.5" fill="#a98450" />
      </g>
    </svg>
  );
}
