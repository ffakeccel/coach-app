# Builds kocum.html (single self-contained file) and site/ (hosted PWA + GitHub Pages ready) from src/
import base64, json, os, shutil, zipfile

os.chdir(os.path.dirname(os.path.abspath(__file__)))

def rd(p):
    return open(p, encoding='utf-8').read()

css = rd('src/app.css')
body = rd('src/app.body.html')
head_js = rd('src/app.head.js')
personas_js = rd('src/personas.js')
md_js = rd('src/part_md.js')
mem_js = rd('src/part_mem.js')
prompt_js = rd('src/app.prompt.js')
qr_js = rd('src/app.qr.js')
ui_js = rd('src/app.ui.js')

SPLASH_SPECS = [
    (430, 932, 3, 'splash-1290x2796.png'),
    (393, 852, 3, 'splash-1179x2556.png'),
    (390, 844, 3, 'splash-1170x2532.png'),
    (428, 926, 3, 'splash-1284x2778.png'),
    (375, 812, 3, 'splash-1125x2436.png'),
    (414, 896, 2, 'splash-828x1792.png'),
    (375, 667, 2, 'splash-750x1334.png'),
]
SPLASH_TAGS = '\n'.join(
    f'<link rel="apple-touch-startup-image" media="screen and (device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {r}) and (orientation: portrait)" href="splash/{fn}">'
    for w, h, r, fn in SPLASH_SPECS
)

AVATAR_IDS = ['coach','trentwins','diago','philbro','haytren','lucas','smaev','mpmd','steve','mike','sam','bpedpremed']

def avatars_js(use_paths):
    lines = ['const AVATARS={']
    for i in AVATAR_IDS:
        if use_paths:
            val = f'avatars/{i}.webp'
        else:
            raw = open(f'src/avatars-512/{i}.webp', 'rb').read()
            val = 'data:image/webp;base64,' + base64.b64encode(raw).decode()
        lines.append(f"  {i}:'{val}',")
    lines.append('};')
    return '\n'.join(lines)

def make_script(use_paths):
    head_full = head_js.replace('/*__COACHES__*/', personas_js).replace('/*__AVATARS__*/', avatars_js(use_paths))
    return '\n'.join([head_full, md_js, mem_js, prompt_js, qr_js, ui_js])

script = make_script(use_paths=False)

template = f'''<!DOCTYPE html>
<html lang="en"__SW_ATTR__>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>Coach</title>
<meta name="theme-color" content="#282623">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Coach">
<meta name="format-detection" content="telephone=no">
<link rel="apple-touch-icon" href="__ICON__">
<link rel="icon" type="image/png" href="__ICON__">
<link rel="manifest" id="manifestLink">
__SPLASH__
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{script}
</script>
</body>
</html>
'''

open('src/template.v2.html', 'w', encoding='utf-8').write(template)

ic = 'data:image/png;base64,' + base64.b64encode(open('apple-touch-icon.png', 'rb').read()).decode()
single = template.replace('__SW_ATTR__', '').replace('__ICON__', ic)
open('kocum.html', 'w', encoding='utf-8').write(single.replace('__SPLASH__\n', ''))

shutil.rmtree('site', ignore_errors=True)
os.makedirs('site')
icons = ('apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png')
for f in icons:
    shutil.copy(f, 'site/' + f)
shutil.copy('src/sw.js', 'site/sw.js')
open('site/.nojekyll', 'w').write('')

os.makedirs('site/avatars')
for i in AVATAR_IDS:
    shutil.copy(f'src/avatars-512/{i}.webp', f'site/avatars/{i}.webp')
os.makedirs('site/splash', exist_ok=True)
for _, _, _, fn in SPLASH_SPECS:
    shutil.copy(f'src/splash/{fn}', f'site/splash/{fn}')

# Rebuild the HTML with path-based avatar URLs for the hosted PWA
site_html_src = f'''<!DOCTYPE html>
<html lang="en"__SW_ATTR__>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>Coach</title>
<meta name="theme-color" content="#282623">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Coach">
<meta name="format-detection" content="telephone=no">
<link rel="apple-touch-icon" href="__ICON__">
<link rel="icon" type="image/png" href="__ICON__">
<link rel="manifest" id="manifestLink">
__SPLASH__
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{make_script(use_paths=True)}
</script>
</body>
</html>
'''

s = (site_html_src
     .replace('__SW_ATTR__', ' data-sw="1"')
     .replace('<link rel="apple-touch-icon" href="__ICON__">', '<link rel="apple-touch-icon" href="apple-touch-icon.png">')
     .replace('<link rel="icon" type="image/png" href="__ICON__">', '<link rel="icon" type="image/png" href="icon-192.png">')
     .replace('<link rel="manifest" id="manifestLink">', '<link rel="manifest" href="manifest.webmanifest">').replace('__SPLASH__', SPLASH_TAGS))
assert '__ICON__' not in s and '__SW_ATTR__' not in s
open('site/index.html', 'w', encoding='utf-8').write(s)

manifest = {
    "name": "Coach",
    "short_name": "Coach",
    "description": "Personal mobile training & harm-reduction coach with parody personas.",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "orientation": "portrait",
    "background_color": "#282623",
    "theme_color": "#282623",
    "lang": "en",
    "icons": [
        {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        {"src": "apple-touch-icon.png", "sizes": "180x180", "type": "image/png"}
    ]
}
json.dump(manifest, open('site/manifest.webmanifest', 'w', encoding='utf-8'), indent=2)

z = zipfile.ZipFile('site.zip', 'w', zipfile.ZIP_DEFLATED)
for root, dirs, files in os.walk('site'):
    for f in files:
        full = os.path.join(root, f)
        z.write(full, os.path.relpath(full, 'site'))
z.close()
print('built v6 successfully:', len(s), 'bytes index.html')
