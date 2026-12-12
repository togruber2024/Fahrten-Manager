import re, pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
shell = (src / 'shell.html').read_text()
js = '\n'.join((src / f).read_text() for f in ['formula.js', 'xlsx.js', 'model.js', 'app-core.js', 'app-steps.js', 'help.js', 'extras.js', 'backup.js', 'gender.js', 'roster.js'])
js = re.sub(r"\nif \(typeof module !== 'undefined'\) module\.exports = \w+;", '', js)
ver = re.search(r'const VERSION = (\d+);', (root / 'sw.js').read_text()).group(1)
js = re.sub(r'const VERSION_FALLBACK = \d+;', f'const VERSION_FALLBACK = {ver};', js)
out = shell.replace('/*__SCRIPTS__*/', js)
(root / 'index.html').write_text(out)
print('index.html', len(out), 'bytes, version', ver)
