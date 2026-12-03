import Image from "next/image";
import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { ModeBanner } from "@/components/layout/mode-banner";
import { cn } from "@/lib/utils";

const ART = { bridge: "/images/obsidian/bridge.svg", vessel: "/images/obsidian/vessel.svg", plinth: "/images/obsidian/plinth.svg" } as const;
export type AuthArt = keyof typeof ART;

/**
 * Frame for sign-in / sign-up. Black header. With `art`: a white form on the left and a black brand
 * image on the right (`side` is drawn over the image). `wide` gives full-width layouts room at 1440px.
 */
export function AuthFrame({ children, wide, art, side }: { children: React.ReactNode; wide?: boolean; art?: AuthArt; side?: React.ReactNode }) {
  const header = (
    <header className="on-dark border-b bg-obsidian">
      <div className={cn("mx-auto flex h-16 items-center justify-between px-5 lg:px-8", art ? "" : wide ? "max-w-[1280px]" : "max-w-5xl")}>
        <BrandMark />
        <LocaleSwitch />
      </div>
    </header>
  );
  if (art) {
    return (
      <div className="flex min-h-dvh flex-col bg-card">
        <ModeBanner />
        {header}
        <div className="grid flex-1 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
          <main className="flex items-center justify-center px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
            <div className="w-full max-w-[460px]">{children}</div>
          </main>
          <aside className="on-dark relative hidden overflow-hidden bg-absolute lg:block" aria-hidden={side ? undefined : true}>
            <Image src={ART[art]} alt="" fill priority sizes="42vw" className="object-cover" />
            {side && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-absolute via-absolute/80 to-transparent p-10 pt-24 xl:p-14 xl:pt-28">{side}</div>}
          </aside>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-dvh bg-background">
      <ModeBanner />
      {header}
      <main className={cn("mx-auto px-5 pb-16 lg:px-8", wide ? "max-w-[1280px] pt-8 md:pt-12" : "max-w-5xl pt-10 md:pt-16")}>{children}</main>
    </div>
  );
}
