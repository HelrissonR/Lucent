"""Package the exact CI-built executable with an isolated, credential-free test profile."""
import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
exe = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
if not exe.is_file():
    raise SystemExit(f'Missing executable: {exe}')
package = out / 'Lucent-Teste-Widgets'
if package.exists():
    raise SystemExit('Use a fresh output directory; existing packages are not overwritten')
(package / 'target').mkdir(parents=True)
shutil.copy2(exe, package / 'target/lucent.exe')
for source in (root / 'scripts/test-package').iterdir():
    if source.is_file():
        shutil.copy2(source, package / source.name)
shutil.copy2(root / 'public/licenses/ionicons.txt', package / 'LICENCA-Ionicons.txt')
settings = {'schema': 8, 'language': 'pt', 'launchAtLogin': False, 'taskbarMode': 'native',
            'hasCompletedSetup': True, 'position': 'top', 'dockAllMonitors': False,
            'winKeySearch': False, 'winKeyMenu': False, 'macosWindowAnimation': False}
with sqlite3.connect(package / 'perfil-inicial.db') as db:
    db.execute('CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)')
    db.execute('INSERT INTO kv VALUES (?, ?, ?)', ('settings', json.dumps(settings), 0))
    assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
    assert json.loads(db.execute("SELECT value FROM kv WHERE key='settings'").fetchone()[0]) == settings
commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
manifest = {'commit': commit, 'build': 'Windows x64, custom-protocol + isolated-test',
            'sha256': {str(p.relative_to(package)).replace('\\', '/'): hashlib.sha256(p.read_bytes()).hexdigest()
                       for p in sorted(package.rglob('*')) if p.is_file()}}
(package / 'manifesto.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
archive = shutil.make_archive(str(out / 'Lucent-Teste-Widgets'), 'zip', out, package.name)
print(archive)
print(hashlib.sha256(Path(archive).read_bytes()).hexdigest())
