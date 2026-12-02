import { BrandMark } from "@/components/layout/brand-mark";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { ModeBanner } from "@/components/layout/mode-banner";

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <ModeBanner />
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <BrandMark />
          <LocaleSwitch />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 md:pt-16">{children}</main>
    </div>
  );
}
