import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { ModeBanner } from "@/components/layout/mode-banner";
import { BrandPanel } from "@/features/brand/brand-panel";
import type { SceneId } from "@/features/brand/scenes";
import { cn } from "@/lib/utils";

/**
 * Frame for sign-in / sign-up / email confirmation. Semi-gloss graphite header (weak sheen).
 * With `scene`: a matte white work area on the left and the graphite brand panel on the right
 * (one message per screen, see features/brand/scenes.ts). On phones the panel follows the form as a short message.
 * `wide` gives full-width layouts (role choice) room at 1440px.
 */
export function AuthFrame({ children, wide, scene }: { children: React.ReactNode; wide?: boolean; scene?: SceneId }) {
  const header = (
    <header className="on-dark surface-graphite-soft border-b">
      <div className={cn("relative mx-auto flex h-16 items-center justify-between px-5 lg:px-8", scene ? "" : wide ? "max-w-[1280px]" : "max-w-5xl")}>
        <BrandMark />
        <LocaleSwitch />
      </div>
    </header>
  );
  if (scene) {
    return (
      <div className="flex min-h-dvh flex-col bg-card">
        <ModeBanner />
        {header}
        <div className="grid flex-1 lg:grid-cols-[minmax(0,56fr)_minmax(0,44fr)]">
          <main className="flex items-start justify-center px-5 py-10 sm:px-8 sm:py-14 lg:items-center lg:px-12 lg:py-16">
            <div className="w-full max-w-[460px]">{children}</div>
          </main>
          <aside className="hidden lg:block" aria-label="TradeBridge">
            <BrandPanel scene={scene} />
          </aside>
          <aside className="lg:hidden" aria-label="TradeBridge">
            <BrandPanel scene={scene} compact noShot />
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
