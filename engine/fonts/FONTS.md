# Font produksi Gimana Sih? — "Kertas Editorial" (Tahap 1)

## Yang dipakai

| Keluarga | Peran | Sumber | Lisensi | File | Ukuran |
|---|---|---|---|---|---|
| **Lora** (Cyreal) | Serif editorial — judul | Google Fonts, subset latin, variabel wght 400–700 | SIL OFL 1.1 | `Lora-Variable.woff2` | 37.788 byte |
| **Source Sans 3** (Adobe) | Sans humanis — kicker, kalimat kunci, label, body, footer | Google Fonts, subset latin, variabel wght 200–900 | SIL OFL 1.1 | `SourceSans3-Variable.woff2` | 28.872 byte |

Total download: **66.660 byte (~65 KB)** — jauh di bawah target Tahap 1 (< 2 MB).
Lisensi lengkap: `OFL-Lora.txt` dan `OFL-SourceSans3.txt` di folder ini.

SHA-256 (verifikasi bundle):
- `Lora-Variable.woff2`: `ddb8c66035104e233fc024669183aad3738b6daa16deee2ebb1241bd0f98ace1`
- `SourceSans3-Variable.woff2`: `19143dca075972bc84e3fd9eab7416dd40cc565dccb2435a044bdfabe060c7d5`

URL unduhan (Google Fonts):
- Lora: `https://fonts.gstatic.com/s/lora/v37/0QIvMX1D_JOuMwr7Iw.woff2`
- Source Sans 3: `https://fonts.gstatic.com/s/sourcesans3/v20/nwpStKy2OAdR1K-IwhWudF-R3w8aZQ.woff2`

Catatan: Google Fonts menyajikan SATU file variabel per keluarga untuk
latin (400 dan 700 memakai URL yang sama) — bukan dua file statis.
Subset latin saja sudah mencakup semua huruf Indonesia (a–z, é tidak
dipakai di naskah kanal ini); bila kelak butuh aksen Eropa, unduh subset
latin-ext (ukuran bertambah, kabari dulu).

## Cara pakai di render

Font TIDAK dimuat lewat `@font-face` di `index.html`, melainkan lewat
`engine/fonts.js` — bundle JS yang berisi kedua file di atas sebagai
base64 + fungsi `registerProductionFonts()` (FontFace API, data: URI).
Alasannya:

1. **Jalur push repo (MCP GitHub push-files) hanya menerima file teks
   UTF-8** — file biner `.woff2` tidak bisa di-push lewat jalur itu.
   Bundle `fonts.js` adalah teks, jadi bisa di-push dan ikut tersalin
   `setup.sh` (`engine/*.js` → `web/`) tanpa mengubah `setup.sh`.
2. **`index.html` tidak berubah sama sekali** — jalur soldier tidak
   tersentuh (soldier tetap DejaVu Serif/Sans/Arial Black).
3. Status muat bisa dicek: `registerProductionFonts()` mengembalikan
   `Promise<{ lora: boolean, sourceSans3: boolean }>` dan menulis
   `window.__fontsStatus`.

File `.woff2` di folder ini adalah **sumber kanonis** bundle tersebut.
Regenerasi bundle: `python3 make-fonts-bundle.py` (folder kerja Tahap 1)
— skrip membaca kedua `.woff2` di sini dan menulis `engine/fonts.js`.

## Fallback

Bila font gagal dimuat (timeout 5 detik / FontFace error), `type.js`
memakai stack `Lora → DejaVu Serif` dan
`Source Sans 3 → DejaVu Sans`. DejaVu sudah terpasang di sistem render,
jadi video tetap jadi — hanya tampilannya kembali ke placeholder Tahap 0.
Kegagalan ini TIDAK boleh disembunyikan: `registerProductionFonts()`
mencatat peringatan di console dan `window.__fontsStatus` bernilai
`false` untuk font yang gagal; skrip uji Tahap 1 memeriksa nilai ini.

## Yang sengaja TIDAK dilakukan di Tahap 1

- Tidak ada `@font-face` di `index.html` (alasan di atas).
- Tidak ada font lain (mis. untuk subtitle burn-in — subtitle tetap
  DejaVu Sans 42 dari Fase 1; restyle subtitle adalah tindak lanjut
  terpisah, bukan Tahap 1).
- Tidak ada subset latin-ext / Cyrillic / Vietnam (tidak dibutuhkan
  naskah Indonesia; hemat kuota).
