"""Build one self-contained index.html from src/.   Usage: python3 -I build.py

Add a category by writing src/<name>.js and listing it in FIGURES. Order here is tab order.
"""
import datetime, pathlib

FIGURES = ['example.js']                               # one file per category

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
blocks = []
for name in ['iso.js'] + FIGURES + ['export.js']:      # runtime first, exporter last
    code = (src / name).read_text()
    assert '</script' not in code, f'{name} must not contain a closing script tag'
    blocks.append(f'<script id="src-{name[:-3]}">\n{code}\n</script>')
html = (src / 'shell.html').read_text()
assert html.count('<!--SCRIPTS-->') == 1
html = html.replace('<!--SKILL-->', '')   # the reference site embeds a download of the skill here
html = html.replace('<!--SCRIPTS-->', '\n'.join(blocks))
now = datetime.datetime.now().astimezone()
html = html.replace('/*ISO_DATE*/', now.isoformat(timespec='minutes')).replace('/*HUMAN_DATE*/', now.strftime('%d %b %Y, %H:%M %Z'))
(root / 'index.html').write_text(html)
print('built index.html', len(html.encode()), 'bytes')
