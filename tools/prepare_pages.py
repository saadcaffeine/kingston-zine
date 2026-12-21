#!/usr/bin/env python3
"""Turn the hand-held photos in docs/photos/ into flat, evenly lit pages in docs/pages/.

    pip install opencv-python-headless numpy
    python3 tools/prepare_pages.py

Each panel lists its corners in the photo (top-left, top-right, bottom-right,
bottom-left, in pixels of the 900x1200 photo). `hide` lists polygons, also in
photo pixels, that cover fingers; they are filled with blank paper.
If you retake or scan a page, update its corners and empty its `hide` list.
"""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
W, H = 900, 1273                       # A7 proportions
PAPER = np.array([222, 184, 206.0])    # BGR lilac
INK = np.array([38, 24, 32.0])

PANELS = {
    "01-cover": dict(photo=2717, quad=[(149,168),(793,141),(786,1140),(99,1085)],
        hide=[[(520,1130),(520,1030),(600,1010),(690,970),(765,1000),(810,1070),(810,1160),(520,1160)],
              [(80,150),(360,100),(360,170),(140,181)], [(80,400),(133,440),(133,660),(80,660)]]),
    "02-asleep": dict(photo=2718, quad=[(143,84),(837,112),(829,1219),(0,1115)],
        hide=[[(-20,900),(60,920),(140,1000),(235,1090),(245,1200),(-20,1200)],
              # ink showing through from the cover
              [(448,684),(494,684),(494,748),(448,748)], [(650,835),(790,835),(790,910),(650,910)],
              [(500,1035),(640,1035),(640,1170),(500,1170)]]),
    "03-beep": dict(photo=2719, quad=[(130,149),(851,74),(886,1215),(109,1225)], hide=[]),
    "04-good-morning": dict(photo=2720, quad=[(59,52),(822,73),(860,1203),(57,1183)],
        hide=[[(30,860),(115,920),(195,1000),(235,1100),(235,1215),(30,1215)],
              [(735,1115),(880,1115),(880,1225),(735,1225)]]),
    "05-cat-stache": dict(photo=2721, quad=[(212,86),(835,3),(846,1172),(185,1073)],
        hide=[[(100,1090),(110,1010),(150,975),(225,975),(262,1010),(276,1085),(276,1110),(100,1110)]]),
    "06-breakfast": dict(photo=2722, crease="bottom", quad=[(292,82),(754,12),(734,764),(217,749)],
        hide=[[(180,430),(264,440),(262,610),(312,655),(343,735),(343,800),(180,800)]]),
    "06-breakfast-foldout": dict(photo=2722, crease="top", quad=[(217,749),(734,764),(731,1199),(172,1199)],
        rows=0.60, hide=[[(150,720),(343,720),(341,810),(300,850),(240,870),(150,860)]]),
    "07-coffee": dict(photo=2723, quad=[(124,82),(851,43),(886,1235),(42,1166)],
        hide=[[(20,880),(95,920),(145,1030),(175,1130),(175,1230),(20,1230)]]),
    "08-neighbour": dict(photo=2724, quad=[(113,110),(836,97),(821,1208),(0,1152)],
        hide=[[(80,80),(270,85),(240,130),(190,166),(146,167),(143,215),(80,240)]]),
    "09-universe": dict(photo=2725, crease="bottom", quad=[(211,6),(608,-14),(615,541),(187,556)],
        hide=[[(170,415),(210,440),(226,480),(236,560),(170,565)]]),
    "09-universe-foldout": dict(photo=2725, crease="top", quad=[(187,556),(615,541),(623,1203),(157,1191)],
        hide=[[(350,1200),(362,1180),(400,1176),(445,1195),(445,1210),(350,1210)]]),
}


def flatten(spec):
    img = cv2.imread(str(ROOT / "docs" / "photos" / f"IMG_{spec['photo']}.jpg"))
    h = round(H * spec.get("rows", 1))
    M = cv2.getPerspectiveTransform(np.float32(spec["quad"]),
                                    np.float32([(0, 0), (W, 0), (W, h), (0, h)]))
    keep = np.full(img.shape[:2], 255, np.uint8)
    for poly in spec["hide"]:
        cv2.fillPoly(keep, [np.int32(poly)], 0)
    page = cv2.warpPerspective(img, M, (W, h), flags=cv2.INTER_CUBIC)
    keep = cv2.warpPerspective(keep, M, (W, h), flags=cv2.INTER_NEAREST)
    keep = cv2.erode(keep, np.ones((13, 13), np.uint8), borderValue=255)

    # Green separates black ink from lilac paper best. Divide by the local
    # paper brightness, so shadows and warm light vanish and only ink stays.
    grey = page[:, :, 1].astype(np.float32)
    mask = (keep > 0).astype(np.float32)
    grey[mask == 0] = np.median(grey[mask > 0])
    small = cv2.resize(grey, (W // 4, h // 4), interpolation=cv2.INTER_AREA)
    lit = cv2.morphologyEx(small.astype(np.uint8), cv2.MORPH_CLOSE,
                           cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    lit = cv2.GaussianBlur(lit.astype(np.float32), (0, 0), 7)
    lit = cv2.resize(lit, (W, h), interpolation=cv2.INTER_CUBIC)
    ratio = grey / np.maximum(lit, 1)

    ratio[mask == 0] = 1
    # Photo borders sit within a few pixels of the edge. At a crease the drawing
    # runs on into the next panel, so clear almost nothing there.
    m = 15
    top = 2 if spec.get("crease") == "top" else m
    bottom = 2 if spec.get("crease") == "bottom" else m
    for band in (np.s_[:top, :], np.s_[-bottom:, :], np.s_[:, :m], np.s_[:, -m:]):
        ratio[band] = np.maximum(ratio[band], 1)
    t = np.clip((ratio - 0.38) / (0.86 - 0.38), 0, 1)      # drops bleed-through
    t = (t * t * (3 - 2 * t))[..., None]
    grain = np.random.default_rng(7).normal(0, 2.2, (h, W, 1))
    grain = cv2.GaussianBlur(grain, (0, 0), 0.8)[..., None] * 1.6
    return np.clip(INK + (PAPER - INK) * t + grain * t, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    out = ROOT / "docs" / "pages"
    out.mkdir(parents=True, exist_ok=True)
    for name, spec in PANELS.items():
        page = flatten(spec)
        cv2.imwrite(str(out / f"{name}.webp"), page, [cv2.IMWRITE_WEBP_QUALITY, 82])
        if not name.endswith("foldout"):
            thumb = cv2.resize(page, (120, 170), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(out / f"{name}-thumb.webp"), thumb, [cv2.IMWRITE_WEBP_QUALITY, 75])
        print(name, page.shape[1], "x", page.shape[0])
