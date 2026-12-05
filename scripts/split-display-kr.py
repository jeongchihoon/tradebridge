# Splits SUIT Variable into Hangul slices that follow Google Fonts' Korean frequency slicing, renamed per the OFL
# Reserved Font Name clause. Only the slices a page's headings use are downloaded (unicode-range).
import re, sys, os
from fontTools.ttLib import TTFont
from fontTools import subset
src, css, out = sys.argv[1], sys.argv[2], sys.argv[3]
NAME = "TB Display KR"
ranges = []
for block in re.findall(r"unicode-range:\s*([^;]+);", open(css).read()):
    cps = set()
    for part in block.split(","):
        part = part.strip().replace("U+", "")
        if "-" in part: a, b = part.split("-"); cps.update(range(int(a, 16), int(b, 16) + 1))
        else: cps.add(int(part, 16))
    ranges.append(cps)
base = TTFont(src); cmap = set(base.getBestCmap())
def is_ko(c): return 0x1100 <= c <= 0x11FF or 0x3130 <= c <= 0x318F or 0xAC00 <= c <= 0xD7A3 or 0xA960 <= c <= 0xA97F or 0xD7B0 <= c <= 0xD7FF
faces = []; n = 0
for cps in ranges:
    want = sorted(c for c in cps if c in cmap and is_ko(c))
    if not want: continue
    f = TTFont(src)
    opts = subset.Options(); opts.flavor = "woff2"; opts.layout_features = ["*"]; opts.name_IDs = ["*"]; opts.notdef_outline = True; opts.hinting = False
    s = subset.Subsetter(opts); s.populate(unicodes=want); s.subset(f)
    for rec in f["name"].names:
        t = rec.toUnicode()
        if "SUIT" in t: rec.string = t.replace("SUIT", NAME.replace(" ", "") if rec.nameID in (6, 20, 25) else NAME)
    fn = f"tb-display-kr-{n:03d}.woff2"; f.save(os.path.join(out, fn))
    # unicode-range from the codepoints really in this file, compacted into runs
    runs = []; start = prev = None
    for c in want:
        if start is None: start = prev = c
        elif c == prev + 1: prev = c
        else: runs.append((start, prev)); start = prev = c
    runs.append((start, prev))
    ur = ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)
    faces.append(f'@font-face{{font-family:"{NAME}";font-style:normal;font-weight:100 900;font-display:swap;src:url("/fonts/tb-display-kr/{fn}") format("woff2");unicode-range:{ur};}}')
    n += 1
# Word spaces for Korean headings come from the Korean face (SUIT's space is wider than Manrope's, as Hangul needs).
f = TTFont(src)
opts = subset.Options(); opts.flavor = "woff2"; opts.name_IDs = ["*"]; opts.notdef_outline = True; opts.hinting = False
s = subset.Subsetter(opts); s.populate(unicodes=[0x20, 0xA0]); s.subset(f)
for rec in f["name"].names:
    t = rec.toUnicode()
    if "SUIT" in t: rec.string = t.replace("SUIT", NAME.replace(" ", "") if rec.nameID in (6, 20, 25) else NAME)
f.save(os.path.join(out, "tb-display-kr-space.woff2"))
faces.append(f'@font-face{{font-family:"{NAME}";font-style:normal;font-weight:100 900;font-display:swap;src:url("/fonts/tb-display-kr/tb-display-kr-space.woff2") format("woff2");unicode-range:U+20,U+A0;}}')
open(os.path.join(out, "faces.css"), "w").write("\n".join(faces) + "\n")
print(n, "files")
