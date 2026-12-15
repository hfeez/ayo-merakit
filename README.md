# 3D Brick Model Viewer (web)

Static website. Upload ALL files in this folder to a GitHub repo (root), then:
Settings -> Pages -> Build and deployment -> Deploy from a branch -> main / (root) -> Save.
After 1-2 minutes the site is at https://USERNAME.github.io/REPO/

First visit: import LDraw complete.zip once (stored in the browser). Or set `libBase` in config.js.
Edit config.js for the teacher repo. LEGO is a trademark of the LEGO Group; unofficial app.
Credits: three.js (MIT), zip.js (BSD-3), LDraw parts library (CC BY 2.0), BrickLink Studio.

## Library otomatis (opsional, disarankan)
1. Unduh complete.zip dari https://library.ldraw.org/library/updates/complete.zip
2. Jalankan: python tools/make-ldraw-lib.py complete.zip ldraw-lib.zip
3. Taruh ldraw-lib.zip di root repo (sebelah index.html), push dengan Git / GitHub Desktop (maks 100 MB per file).
4. Kunjungan pertama setiap perangkat akan mengunduh file itu otomatis, lalu disimpan di browser.

## Cara paling efektif: library per-file di situs (disarankan)
1. Unduh complete.zip dari https://library.ldraw.org/library/updates/complete.zip
2. Di folder repo web: python tools/make-ldraw-site.py complete.zip ldraw
3. git add ldraw && git commit -m "ldraw library" && git push   (jangan lewat upload web)
Browser hanya mengambil part yang dipakai model, lalu menyimpannya sehingga pembukaan berikutnya instan.
Urutan: libBase (folder ldraw/) -> libZip (ldraw-lib.zip) -> impor manual complete.zip.
