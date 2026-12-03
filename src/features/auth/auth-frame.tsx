import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { ModeBanner } from "@/components/layout/mode-banner";
import { cn } from "@/lib/utils";

/** Frame for sign-in / sign-up. `wide` gives full-width layouts (role photos, split screens) room at 1440px. */
export function AuthFrame({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-background">
      <ModeBanner />
      <header className="border-b bg-card">
        <div className={cn("mx-auto flex h-16 items-center justify-between px-5 lg:px-8", wide ? "max-w-[1280px]" : "max-w-5xl")}>
          <BrandMark />
          <LocaleSwitch />
        </div>
      </header>
      <main className={cn("mx-auto px-5 pb-16 lg:px-8", wide ? "max-w-[1280px] pt-8 md:pt-12" : "max-w-5xl pt-10 md:pt-16")}>{children}</main>
    </div>
  );
}
