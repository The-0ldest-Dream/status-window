#!/usr/bin/env python3
"""Bundle the site into ONE html file for quick previews (phone, email, file:// ...).

    python3 tools/build-preview.py            ->  dist/status-window-preview.html

Not needed for GitHub Pages: deploy the folder as-is.
"""
import base64, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
read = lambda p, mode='r': open(os.path.join(root, p), mode, **({} if 'b' in mode else {'encoding': 'utf-8'})).read()
data_uri = lambda p, mime: f"data:{mime};base64," + base64.b64encode(read(p, 'rb')).decode()

html = read('index.html')

def inline_css(m):
    return '<style>\n' + read(m.group(1)) + '\n</style>'

def inline_js(m):
    code = read(m.group(1))
    assert '</script' not in code, m.group(1)
    code = code.replace("'assets/tree.webp'", "'" + data_uri('assets/tree.webp', 'image/webp') + "'")
    code = code.replace('"assets/tree.webp"', '"' + data_uri('assets/tree.webp', 'image/webp') + '"')
    code = code.replace('src="assets/tree.webp"', 'src="' + data_uri('assets/tree.webp', 'image/webp') + '"')
    return '<script>\n' + code + '\n</script>'

html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">', inline_css, html)
html = re.sub(r'<script src="(js/[^"]+)"></script>', inline_js, html)
html = re.sub(r'<link rel="manifest"[^>]*>\n?', '', html)
html = html.replace('href="assets/icons/favicon.png"', 'href="' + data_uri('assets/icons/favicon.png', 'image/png') + '"')
html = html.replace('href="assets/icons/apple-touch-icon.png"', 'href="' + data_uri('assets/icons/apple-touch-icon.png', 'image/png') + '"')

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'dist', 'status-window-preview.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('wrote', out, round(len(html) / 1024), 'KB')
