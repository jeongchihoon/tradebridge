# TB Display KR

Korean heading face of TradeBridge. It is **SUIT Variable 2.0.5** by SUNN (https://sun.fo/suit), licensed under the
SIL Open Font License 1.1 (`OFL.txt`). Changes: Hangul only, split into 86 WOFF2 files that follow Google Fonts' Korean
frequency slices (`unicode-range` in `src/app/tb-display-kr.css`), and renamed "TB Display KR" because "SUIT" is a
Reserved Font Name. Rebuild: `python scripts/split-display-kr.py SUIT-Variable.ttf noto-sans-kr.css <out>` (fontTools,
brotli; the CSS is Google Fonts' Noto Sans KR stylesheet, used only for its slice ranges).
