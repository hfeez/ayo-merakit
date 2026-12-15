"""Unpack LDraw complete.zip into a folder that is served by your GitHub Pages site (parts/, p/, LDConfig.ldr + index.json).
Usage:  python make-ldraw-site.py complete.zip ldraw
Then in the web repo:  git add ldraw && git commit -m "ldraw library" && git push
(Use Git or GitHub Desktop; the GitHub web upload page cannot take this many files.)"""
import json, os, re, sys, zipfile

src = sys.argv[1] if len(sys.argv) > 1 else 'complete.zip'
out = sys.argv[2] if len(sys.argv) > 2 else 'ldraw'
pat = re.compile(r'(?:^|/)(parts/.+|p/.+|LDConfig\.ldr)$', re.I)
paths, size = [], 0
with zipfile.ZipFile(src) as z:
    for info in z.infolist():
        if info.is_dir():
            continue
        m = pat.search(info.filename)
        if not m:
            continue
        key = m.group(1)
        if key.lower().endswith(('.png', '.jpg', '.jpeg')):
            continue
        if key.lower().startswith('ldconfig'):
            name, idx = 'LDConfig.ldr', 'ldconfig.ldr'
        else:
            name = idx = key.lower()
        dest = os.path.join(out, name)
        os.makedirs(os.path.dirname(dest) or '.', exist_ok=True)
        data = z.read(info)
        with open(dest, 'wb') as f:
            f.write(data)
        size += len(data)
        paths.append(idx)
with open(os.path.join(out, 'index.json'), 'w') as f:
    json.dump(sorted(set(paths)), f, separators=(',', ':'))
print('%d files, %.0f MB -> %s/ (index.json included)' % (len(paths), size / 1048576, out))
