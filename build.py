"""Build the single self-contained index.html from src/.   Usage: python3 -I build.py

To add a category, write src/<name>.js and add it to FIGURES below. Order here is tab order.
The runtime, exporter, page shell and smoke tester are copied into the skill's kit on every build, and the
whole skill folder is zipped and embedded behind the page's "skill" download link. Edit the skill, then build:
the global install (a symlink to this folder) is live at once, and the download follows with the build.
"""
import base64, datetime, io, pathlib, shutil, zipfile

import os
ALL = ['music.js', 'boards.js', 'ui.js', 'mechanisms.js', 'bench.js', 'teardowns.js', 'desk.js', 'systems.js', 'home.js', 'maps.js']
import subprocess
def ready(f):                                          # a file that is missing or does not parse is left out, with a warning
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', f)
    if not os.path.exists(p): return False
    ok = subprocess.run(['node', '--check', p], capture_output=True).returncode == 0
    if not ok: print('SKIPPED (does not parse):', f)
    return ok
FIGURES = [f for f in ALL if ready(f)]                 # one file per category, in tab order

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
order = ['iso.js'] + FIGURES + ['export.js']          # runtime first, exporter last
blocks = []
for name in order:
    code = (src / name).read_text()
    assert '</script' not in code, f'{name} must not contain a closing script tag'
    blocks.append(f'<script id="src-{name[:-3]}">\n{code}\n</script>')
# keep the skill's kit in step with the site, then pack the whole skill and embed it behind the header's download link,
# so the copy a reader downloads is always the one this page was built with
skill = root / '.claude' / 'skills' / 'iso-figure'
kit = skill / 'kit'
(kit / 'src').mkdir(parents=True, exist_ok=True)
(kit / 'tools').mkdir(exist_ok=True)
for name in ('iso.js', 'export.js', 'shell.html'):
    shutil.copyfile(src / name, kit / 'src' / name)
shutil.copyfile(root / 'tools' / 'smoke.js', kit / 'tools' / 'smoke.js')
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(skill.rglob('*')):
        if p.is_file() and p.name != '.DS_Store':
            info = zipfile.ZipInfo('iso-figure/' + p.relative_to(skill).as_posix(), date_time=(2026, 1, 1, 0, 0, 0))   # fixed stamp: same input, same bytes
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, p.read_bytes())
packed = base64.b64encode(buf.getvalue()).decode()
link = (f'<a class="pill" id="skill" download="iso-figure.skill" href="data:application/zip;base64,{packed}" title="Download the iso-figure skill this page was built with" aria-label="Download the iso-figure skill">'
        '<svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M7 1.5v7.6M3.7 6L7 9.3 10.3 6M2 12.5h10"/></svg>skill</a>')

html = (src / 'shell.html').read_text()
assert html.count('<!--SCRIPTS-->') == 1 and html.count('<!--SKILL-->') == 1
html = html.replace('<!--SKILL-->', link)
html = html.replace('<!--SCRIPTS-->', '\n'.join(blocks))
now = datetime.datetime.now().astimezone()
html = html.replace('/*ISO_DATE*/', now.isoformat(timespec='minutes')).replace('/*HUMAN_DATE*/', now.strftime('%d %b %Y, %H:%M %Z'))
(root / 'index.html').write_text(html)

print('built index.html', len(html.encode()), 'bytes · skill archive', len(buf.getvalue()), 'bytes ·', now.strftime('%d %b %Y, %H:%M %Z'))
