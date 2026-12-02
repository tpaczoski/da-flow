"""Paczka DA (zip) → fpweb/data: nowe pliki zastępują stare, ale zachowuje: dni tylko w starych danych, H1 DA (h1da) i sumy DA świec (pola 16/17) gdy świece się zgadzają.
Użycie: python tools/da_package_merge.py <zip> <katalog_kopii>"""
import json, os, glob, sys, zipfile, shutil
Z, BAK = sys.argv[1], sys.argv[2]; D = '/home/claude/fpweb/data/'
os.makedirs(BAK, exist_ok=True); [shutil.copy(f, BAK) for f in glob.glob(D + '*.json')]
zf = zipfile.ZipFile(Z); rep = []
for n in [x for x in zf.namelist() if x.startswith('data/') and x.endswith('.json')]:
    N = json.loads(zf.read(n)); op = D + os.path.basename(n); O = json.load(open(op)) if os.path.exists(op) else {}
    for d, od in O.items():
        if d not in N: N[d] = od; rep.append(f'{n} {d}: zachowany ze starych'); continue
        nd = N[d]
        if od.get('h1da') and not nd.get('h1da'): nd['h1da'] = od['h1da']; nd['h1da_src'] = od.get('h1da_src', ''); rep.append(f'{n} {d}: H1 DA przeniesione')
        ob, nb = od.get('boxes', []), nd.get('boxes', []); c = 0
        if len(ob) == len(nb):
            for a, b in zip(ob, nb):
                if a and b and len(a) > 17 and a[16] is not None and a[0] == b[0] and abs(a[4] - b[4]) < 1e-9:
                    while len(b) < 18: b.append(None)
                    b[16], b[17] = a[16], a[17]; c += 1
        if c: rep.append(f'{n} {d}: sumy DA w {c} świecach')
    json.dump(N, open(op, 'w'), separators=(',', ':'), ensure_ascii=False)
print('\n'.join(rep) or 'bez przeniesień')
