"""Shrink LDraw complete.zip into ldraw-lib.zip (only parts/, p/ and LDConfig.ldr, no images).
Usage:  python make-ldraw-lib.py complete.zip ldraw-lib.zip
Then put ldraw-lib.zip in the ROOT of the web repo (next to index.html) and push it with git / GitHub Desktop.
GitHub rejects files over 100 MB, and the web upload page only accepts files up to 25 MB."""
import re, sys, zipfile, os

src = sys.argv[1] if len(sys.argv) > 1 else 'complete.zip'
out = sys.argv[2] if len(sys.argv) > 2 else 'ldraw-lib.zip'
pat = re.compile(r'(?:^|/)(parts/.+|p/.+|LDConfig\.ldr)$', re.I)
n = 0
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
    for info in zin.infolist():
        if info.is_dir():
            continue
        m = pat.search(info.filename)
        if not m:
            continue
        key = m.group(1)
        if key.lower().endswith(('.png', '.jpg', '.jpeg')):
            continue
        if key.lower().startswith('ldconfig'):
            key = 'LDConfig.ldr'
        zout.writestr(key, zin.read(info), zipfile.ZIP_DEFLATED, 9)
        n += 1
mb = os.path.getsize(out) / 1048576
print('%d files -> %s (%.1f MB)' % (n, out, mb))
if mb >= 100:
    print('WARNING: larger than 100 MB, GitHub will reject it.')
elif mb >= 50:
    print('Note: GitHub shows a warning for files over 50 MB, but accepts them.')
