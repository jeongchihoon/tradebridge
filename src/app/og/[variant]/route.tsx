import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

/**
 * Link preview images for the two links sent to buyers (home and /for-buyers). Drawn with the brand colours, no photo:
 * every photo is used once on the site. English only, because the links go to overseas buyers.
 */
const VARIANTS = {
  home: { kicker: "Korean beauty brands × global buyers", title: "Meet the right partner, then talk with interpreted captions", foot: "Reviewed companies · Your time zone · Meeting notes" },
  buyers: { kicker: "For overseas buyers", title: "Meet Korean beauty brands in your language", foot: "Try the buyer demo · No sign-up · Fictional data" },
} as const;

export function GET(_req: Request, { params }: { params: Promise<{ variant: string }> }) {
  return params.then(({ variant }) => {
    const v = VARIANTS[variant as keyof typeof VARIANTS] ?? VARIANTS.home;
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: brand.colors.obsidian, color: "#FAFAFA" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>{brand.name}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 28, color: "#BDBDBD", marginBottom: 20 }}>{v.kicker}</div>
            <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.12, letterSpacing: -1, maxWidth: 980 }}>{v.title}</div>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#BDBDBD", borderTop: "1px solid #333333", paddingTop: 28 }}>{v.foot}</div>
        </div>
      ),
      { width: 1200, height: 630 },
    );
  });
}
