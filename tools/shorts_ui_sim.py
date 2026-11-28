#!/usr/bin/env python3
"""Simulator overlay UI YouTube Shorts / TikTok / Reels (Fase 4, §9.1).

Merender frame preview dengan simulasi elemen UI platform di atas frame
video, lalu memeriksa apakah zona subtitle (lower-middle safe zone)
bersih dari overlay UI — BUKAN sekadar mengunci persentase posisi.

Zona UI dimodelkan dari tata letak aplikasi nyata (diukur dari
tangkapan layar Shorts/TikTok/Reels 1080x1920; lihat catatan di bawah).
Angka-angka ini pendekatan — bila tampilan aplikasi berubah, sesuaikan
konstanta di UI_ZONES. Zona bisa di-override lewat --zones JSON.

Pemakaian:
  python3 tools/shorts_ui_sim.py frame.jpg --subtitle-zone 1660,1770 \
      --platform youtube --out preview.png --report report.json
  python3 tools/shorts_ui_sim.py frame.jpg --platform tiktok --all

Output: gambar preview (PNG) + laporan JSON/teks: tiap zona UI yang
bertabrakan dengan zona subtitle, luas tumpang tindih (px2 + % zona
subtitle), dan vonis LOLOS / TIDAK LOLOS + rekomendasi posisi.

Zona subtitle default: y 1660-1770 (posisi pilot: Source Sans 3 42px,
2 baris, MarginV 150 -> teks berakhir 150 px dari bawah = y 1770).
"""
import argparse
import json
import sys

from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920

# Zona UI (x0, y0, x1, y1, label) per platform — pendekatan dari tangkapan
# layar aplikasi nyata 1080x1920 (2026):
# - YouTube Shorts: rail kanan (avatar+like+komen+share) x~960-1070,
#   y~1000-1700; info bawah kiri (channel+deskripsi+audio) y~1640-1860;
#   bar atas (search/menu) y~0-130.
# - TikTok: rail kanan y~880-1650; info bawah y~1600-1840; nav bawah
#   y~1840-1920 (home/discover/+ /inbox/profil).
# - Reels: rail kanan y~950-1680; info bawah y~1620-1840; nav bawah
#   y~1840-1920.
UI_ZONES = {
    "youtube": [
        (955, 1000, 1075, 1700, "rail kanan: avatar/like/komen/share"),
        (20, 1640, 940, 1860, "info bawah: channel + deskripsi + audio"),
        (0, 0, 1080, 130, "bar atas: judul/search/menu"),
    ],
    "tiktok": [
        (955, 880, 1075, 1650, "rail kanan: avatar/like/komen/share"),
        (20, 1600, 940, 1840, "info bawah: @channel + deskripsi + musik"),
        (0, 1840, 1080, 1920, "nav bawah: Home/Discover/+/Inbox/Profil"),
        (0, 0, 1080, 120, "bar atas: LIVE/Following/For You"),
    ],
    "reels": [
        (955, 950, 1075, 1680, "rail kanan: like/komen/share"),
        (20, 1620, 940, 1840, "info bawah: channel + deskripsi + audio"),
        (0, 1840, 1080, 1920, "nav bawah: Home/Search/Reels/Profil"),
        (0, 0, 1080, 120, "bar atas: Reels + kamera"),
    ],
}

# Zona subtitle default (pilot): y 1660-1770, lebar teks maks 42 karakter
# ~ 900 px terpusat (x 90-990).
DEFAULT_SUB_ZONE = (90, 1660, 990, 1770)


def _rect_overlap(a, b):
    x0 = max(a[0], b[0])
    y0 = max(a[1], b[1])
    x1 = min(a[2], b[2])
    y1 = min(a[3], b[3])
    if x1 <= x0 or y1 <= y0:
        return 0
    return (x1 - x0) * (y1 - y0)


def check_overlap(sub_zone, zones):
    """Hitung tumpang tindih zona subtitle vs tiap zona UI."""
    sub_area = max((sub_zone[2] - sub_zone[0]) * (sub_zone[3] - sub_zone[1]), 1)
    hits = []
    for (x0, y0, x1, y1, label) in zones:
        ov = _rect_overlap(sub_zone, (x0, y0, x1, y1))
        if ov > 0:
            hits.append({"zone": label, "rect": [x0, y0, x1, y1],
                         "overlap_px2": ov,
                         "overlap_pct_subtitle": round(100 * ov / sub_area, 2)})
    total = sum(h["overlap_px2"] for h in hits)
    return {"subtitle_zone": list(sub_zone),
            "subtitle_area_px2": sub_area,
            "hits": hits,
            "total_overlap_px2": total,
            "total_overlap_pct": round(100 * total / sub_area, 2),
            "verdict": "TIDAK LOLOS" if total > 0 else "LOLOS"}


def _rounded_rect(d, box, radius, **kw):
    try:
        d.rounded_rectangle(box, radius=radius, **kw)
    except AttributeError:
        d.rectangle(box, **kw)


def draw_ui(draw, platform):
    """Gambar simulasi elemen UI di atas frame (semi-transparan)."""
    zones = UI_ZONES[platform]
    # Rail kanan: avatar + 3 tombol bulat + label angka.
    rail_x = 1015
    if platform == "youtube":
        items = [(1060, "avatar"), (1200, "like"), (1330, "komen"),
                 (1460, "share"), (1600, "musik")]
    elif platform == "tiktok":
        items = [(940, "avatar"), (1080, "like"), (1220, "komen"),
                 (1360, "share"), (1520, "musik")]
    else:
        items = [(1010, "avatar"), (1150, "like"), (1290, "komen"),
                 (1430, "share"), (1570, "musik")]
    for y, label in items:
        draw.ellipse([rail_x - 34, y - 34, rail_x + 34, y + 34],
                     fill=(0, 0, 0, 110), outline=(255, 255, 255, 220), width=3)
        draw.text((rail_x, y - 8), label[0].upper(), fill=(255, 255, 255, 230),
                  anchor="mm")
    # Info bawah kiri: baris channel + 2 baris deskripsi + baris audio.
    y0 = {"youtube": 1640, "tiktok": 1600, "reels": 1620}[platform]
    draw.rectangle([20, y0, 940, y0 + 220], fill=(0, 0, 0, 90))
    draw.text((24, y0 + 8), "@gimana.sih  •  Subscribe", fill=(255, 255, 255, 235))
    draw.text((24, y0 + 48), "Kenapa pesawat bisa terbang padahal berat banget?",
              fill=(255, 255, 255, 220))
    draw.text((24, y0 + 88), "#sains #fisika #gimanasich",
              fill=(255, 255, 255, 220))
    draw.text((24, y0 + 128), "♪  suara asli - gimana.sih",
              fill=(255, 255, 255, 200))
    # Bar atas.
    draw.rectangle([0, 0, 1080, 60], fill=(0, 0, 0, 80))
    draw.text((24, 16), "Shorts" if platform == "youtube" else platform.title(),
              fill=(255, 255, 255, 235))
    # Nav bawah (TikTok/Reels).
    if platform in ("tiktok", "reels"):
        draw.rectangle([0, 1840, 1080, 1920], fill=(0, 0, 0, 140))
        for i, t in enumerate(["Home", "Search", "+", "Inbox", "Profil"]):
            draw.text((108 + i * 216, 1870), t, fill=(255, 255, 255, 220),
                      anchor="mm")
    return zones


def simulate(frame_path, platform, sub_zone, out_path):
    """Render preview + kembalikan laporan overlap."""
    img = Image.open(frame_path).convert("RGB").resize((W, H))
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    zones = draw_ui(d, platform)
    # Garis zona subtitle (hijau bila bersih, merah bila tertabrak).
    report = check_overlap(sub_zone, zones)
    color = (220, 40, 40, 255) if report["hits"] else (40, 200, 80, 255)
    d.rectangle(sub_zone, outline=color, width=5)
    d.text((sub_zone[0] + 6, sub_zone[1] - 30),
           "ZONA SUBTITLE" + (" — TERTABRAK UI!" if report["hits"] else " — bersih"),
           fill=color)
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    img.save(out_path)
    return report


def recommend_position(report, sub_zone):
    """Rekomendasi posisi bila tidak lolos.

    Dua perbaikan terpisah (jangan dicampur):
    * VERTIKAL: naikkan subtitle ke atas zona UI yang PALING BANYAK
      menabrak (biasanya info bawah: channel+deskripsi) — dasar subtitle
      30 px di atas y0 zona itu. Rail kanan TIDAK dipakai sebagai patokan
      vertikal (ia memanjang dari atas ke bawah; menaikkan subtitle
      sampai di atas rail = subtitle di tengah layar, absurd).
    * HORIZONTAL: bila rail kanan masih menabrak tepi kanan subtitle,
      persempit lebar teks (x1 maks 940) — bukan digeser ke atas.
    """
    if not report["hits"]:
        return None
    main_hit = max(report["hits"], key=lambda h: h["overlap_px2"])
    top = main_hit["rect"][1]
    height = sub_zone[3] - sub_zone[1]
    new_y1 = top - 30  # jarak aman 30 px di atas zona penabrak utama
    new_y0 = new_y1 - height
    rail_hit = [h for h in report["hits"] if "rail" in h["zone"]]
    return {"y0": new_y0, "y1": new_y1,
            "margin_v_baru": H - new_y1,
            "x1_maks": 940 if rail_hit else sub_zone[2],
            "catatan": f"Naikkan subtitle agar dasarnya di y={new_y1} "
                       f"(MarginV ~{H - new_y1}), 30 px di atas zona "
                       f"'{main_hit['zone']}' (y={top})." +
                       (" Persempit lebar teks sampai x1<=940 supaya "
                        "tidak menyentuh rail kanan." if rail_hit else "")}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Simulator overlay UI Shorts/TikTok/Reels (Fase 4 §9.1).")
    ap.add_argument("frame", help="frame video 1080x1920 (JPG/PNG)")
    ap.add_argument("--platform", default="youtube",
                    choices=list(UI_ZONES))
    ap.add_argument("--all", action="store_true",
                    help="uji ketiga platform sekaligus")
    ap.add_argument("--subtitle-zone", default="90,1660,990,1770",
                    help="x0,y0,x1,y1 zona subtitle (default: posisi pilot)")
    ap.add_argument("--out", default="preview-ui.png")
    ap.add_argument("--report", default=None,
                    help="file JSON laporan (default: <out>.json)")
    args = ap.parse_args(argv)

    sub_zone = tuple(int(v) for v in args.subtitle_zone.split(","))
    if len(sub_zone) != 4:
        print("ERROR: --subtitle-zone harus x0,y0,x1,y1", file=sys.stderr)
        return 2
    platforms = list(UI_ZONES) if args.all else [args.platform]
    full = {"frame": args.frame, "subtitle_zone": list(sub_zone),
            "platforms": {}}
    for plat in platforms:
        out = args.out
        if args.all:
            base, ext = args.out.rsplit(".", 1)
            out = f"{base}-{plat}.{ext}"
        report = simulate(args.frame, plat, sub_zone, out)
        report["rekomendasi"] = recommend_position(report, sub_zone)
        full["platforms"][plat] = report
        print(f"[{plat}] {report['verdict']}: tumpang tindih "
              f"{report['total_overlap_pct']}% zona subtitle "
              f"({report['total_overlap_px2']} px2) -> {out}")
        for h in report["hits"]:
            print(f"    - {h['zone']}: {h['overlap_pct_subtitle']}%")
        if report["rekomendasi"]:
            print(f"    rekomendasi: {report['rekomendasi']['catatan']}")
    rep_path = args.report or (args.out + ".json")
    with open(rep_path, "w", encoding="utf-8") as f:
        json.dump(full, f, ensure_ascii=False, indent=1)
    print(f"laporan: {rep_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
