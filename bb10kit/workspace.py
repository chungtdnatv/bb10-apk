"""Discover projects from descriptors and validate the exact selected build."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from .bar import logical_lines, verify


def digest(path):
    result = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            result.update(block)
    return result.hexdigest()


def identity(project):
    xml = ET.parse(project / 'bar-descriptor.xml')
    def field(key):
        value = (xml.findtext('{*}' + key) or '').strip()
        if not value:
            raise ValueError(f'{project.name}: missing {key}')
        return value
    version = field('versionNumber') + '.' + field('buildId')
    if not re.fullmatch(r'\d+\.\d+\.\d+\.\d+', version):
        raise ValueError('Invalid version: ' + version)
    return dict(app=project.name, name=field('name'), package=field('id'), version=version)


def unique(root, name, package, current=None):
    for cfg in (root / 'apps').glob('*/bb10.json'):
        if cfg.parent == current:
            continue
        if cfg.parent.name.casefold() == name.casefold() or identity(cfg.parent)['package'].casefold() == package.casefold():
            raise ValueError('App name or package already belongs to ' + str(cfg.parent))


def preflight(project, settings):
    meta = identity(project)
    unique(project.parent.parent, project.name, meta['package'], project)
    output = Path(settings['output'])
    if output.parent != Path('build') or not re.fullmatch(re.escape(project.name) + r'-[\w-]+\.bar', output.name):
        raise ValueError('Expected build/<App>-<variant>.bar')
    if not (project / settings['build_script']).is_file():
        raise ValueError('Missing build script')
    assets = project / 'assets'
    if not (assets / 'main.qml').is_file():
        raise ValueError('Missing assets/main.qml')
    qml = sorted(assets.rglob('*.qml'))
    for path in qml:
        text = path.read_text(encoding='utf-8-sig')
        if not text.strip() or re.search(r'(?:^|[;{\n])\s*onPopTransitionStarted\s*:', text):
            raise ValueError(f'{path}: empty QML or unsupported popTransitionStarted signal')
        for ref in re.findall(r"""(?m)^\s*import\s+["']([^"']+\.js)["']""", text):
            target = (path.parent / ref).resolve()
            if not target.is_relative_to(assets.resolve()) or not target.is_file():
                raise ValueError(f'{path}: missing local import {ref}')
        if re.search(r'(?m)^\s*Timer\s*\{', text) and not re.search(r'(?m)^\s*import\s+QtQuick\s+1\.0\s*$', text):
            raise ValueError(f'{path}: Timer requires import QtQuick 1.0 on BB10')
    local = project.parent.parent / '.tools/qmllint'
    lint = os.environ.get('BB10_QMLLINT') or (str(local) if local.is_file() else shutil.which('qmllint'))
    if lint and not os.environ.get('BB10_QMLLINT'):
        if subprocess.run([lint, '--version'], capture_output=True).returncode:
            lint = None
    if lint:
        subprocess.run([lint, *qml], check=True)
    return dict(meta, qml=len(qml), syntax_lint=bool(lint), app_sources_sha256=fingerprint(project))


def manifest(path):
    with zipfile.ZipFile(path) as z:
        lines = logical_lines(z.read('META-INF/MANIFEST.MF'))
    def one(field):
        values = [line.split(': ', 1)[1] for line in lines if line.startswith(field + ': ')]
        if len(values) != 1:
            raise ValueError('Expected one ' + field)
        return values[0]
    return dict(package=one('Package-Name'), version=one('Package-Version'))


def check_bar(project, path):
    report = verify(path)
    meta = identity(project)
    actual = manifest(path)
    entries = [e.get('id') for e in ET.parse(project / 'bar-descriptor.xml').findall('{*}entryPoint')]
    if any(meta[k] != actual[k] for k in actual) or report['entry_points'] != (entries or [project.name]):
        raise ValueError(f'Wrong app/version/entry: expected {meta}, got {actual} {report["entry_points"]}')
    with zipfile.ZipFile(path) as z:
        if 'native/assets/.assets.index' not in z.namelist():
            raise ValueError('Missing Cascades asset index')
        assets = project / 'assets'
        sources = {p.relative_to(assets).as_posix(): p for p in assets.rglob('*')
                   if p.is_file() and p.suffix in ('.qml', '.js')}
        packaged = {n[len('native/assets/'):] for n in z.namelist()
                    if n.startswith('native/assets/') and n.endswith(('.qml', '.js'))}
        if 'main.qml' not in sources or sources.keys() != packaged:
            raise ValueError('Missing main.qml or mismatched UI file set')
        for name, source in sources.items():
            if z.read('native/assets/' + name) != source.read_bytes():
                raise ValueError('Stale packaged UI: ' + name)
    sha = digest(path)
    record = path.parent / 'build.json'
    if record.is_file() and re.fullmatch('[0-9a-f]{64}', path.parent.name):
        saved = json.loads(record.read_text())
        if sha != path.parent.name or sha != saved['sha256']:
            raise ValueError('Archive digest mismatch')
        if saved.get('app_sources_sha256') and saved['app_sources_sha256'] != fingerprint(project):
            raise ValueError('App sources differ from archived build')
    return dict(report, **meta, sha256=sha)


def archive(root, path, report):
    app, version = report['app'], report['version']
    parent = root / 'dist' / app / version / report['sha256']
    parent.mkdir(parents=True, exist_ok=True)
    dest = parent / path.name
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        staged = Path(tmp) / path.name
        shutil.copyfile(path, staged)
        if digest(staged) != report['sha256']:
            raise ValueError('BAR changed during export')
        staged.replace(dest)
        record = Path(tmp) / 'build.json'
        record.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')
        record.replace(parent / record.name)
    return dest


def catalog(root, kind=None):
    if kind in (None, 'source'):
        for cfg in sorted((root / 'apps').glob('*/bb10.json')):
            try:
                data = identity(cfg.parent)
                companions = json.loads(cfg.read_text()).get('companions', [])
                if companions:
                    data['companions'] = ','.join(companions)
            except (ValueError, OSError, ET.ParseError) as error:
                data = dict(warning=str(error))
            yield dict(kind='source', path=str(cfg.parent.relative_to(root)), **data)
    if kind == 'source':
        return
    for folder, category in [('original-apps','original'), ('originals','original'),
                             ('builds','release'), ('dist','build'), ('work','legacy')]:
        for path in sorted((root / folder).rglob('*')):
            if not path.is_file() or path.suffix.lower() not in ('.apk','.bar'):
                continue
            rel = path.relative_to(root)
            role = category
            if folder == 'original-apps' and ('work' in rel.parts or path.name.startswith('fixed-')):
                role = 'legacy'
            if folder == 'dist' and len(rel.parts) == 2:
                role = 'export'
            if kind and role != kind:
                continue
            row = dict(kind=role, path=str(rel), sha256=digest(path), bytes=path.stat().st_size)
            if path.suffix.lower() == '.bar':
                try:
                    row.update(manifest(path))
                except (ValueError, KeyError, zipfile.BadZipFile):
                    row['warning'] = 'Unreadable BAR manifest'
            yield row
    if kind in (None,'legacy'):
        for path in sorted(root.glob('*')):
            if path.is_file() and path.suffix.lower() in ('.apk','.bar'):
                yield dict(kind='legacy', path=path.name, sha256=digest(path))


def store_original(root, app, path):
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_-]{0,63}', app):
        raise ValueError('Invalid archive name')
    suffix = path.suffix.lower()
    if suffix not in ('.apk','.bar'):
        raise ValueError('Expected APK or BAR')
    with zipfile.ZipFile(path) as z:
        z.getinfo('AndroidManifest.xml' if suffix == '.apk' else 'META-INF/MANIFEST.MF')
    sha = digest(path)
    dest = root / 'originals' / app / sha / path.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
            staged = Path(tmp) / path.name
            shutil.copyfile(path, staged)
            if digest(staged) != sha:
                raise ValueError('Original changed during import')
            os.link(staged, dest)
    if digest(dest) != sha:
        raise ValueError('Archived bytes differ, refusing overwrite')
    return dest


def source_files(project):
    """Only app-owned inputs, including declared companion projects."""
    cfg = json.loads((project / 'bb10.json').read_text())
    bases = [project]
    for name in cfg.get('companions', []):
        path = project.parent / name
        if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]*', name) or not path.is_dir() or path.is_symlink() or (path / 'bb10.json').exists():
            raise ValueError('Invalid companion: ' + name)
        bases.append(path)
    for base in bases:
        for path in sorted(base.rglob('*')):
            if set(path.relative_to(base).parts) & {'build', '.git', '__pycache__', '.cache'}:
                continue
            if path.is_file() and not path.is_symlink():
                yield path


def fingerprint(project):
    result = hashlib.sha256()
    for path in source_files(project):
        result.update(path.relative_to(project.parent).as_posix().encode() + b'\0')
        result.update(bytes.fromhex(digest(path)))
    return result.hexdigest()


def locate(project, term):
    needle = term.casefold()
    for path in source_files(project):
        rel = str(path.relative_to(project.parent.parent))
        if needle in path.name.casefold():
            yield rel
        elif path.suffix.lower() in {'.cpp','.c','.h','.hpp','.qml','.js','.cjs','.xml','.py','.sh','.json','.txt','.md'}:
            for i, line in enumerate(path.read_text(errors='replace').splitlines(), 1):
                if needle in line.casefold():
                    yield f'{rel}:{i}: {line.strip()[:160]}'


def archive_apk(root, app, original, result):
    if original.suffix.lower() != '.apk' or result.suffix.lower() != '.apk':
        raise ValueError('Expected input and result APK files')
    with zipfile.ZipFile(result) as archive_file:
        archive_file.getinfo('AndroidManifest.xml')
    source = store_original(root, app, original)
    sha = digest(result)
    if sha == source.parent.name:
        raise ValueError('Output APK is identical to input')
    folder = root / 'dist' / 'apk' / app / source.parent.name / sha
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / result.name
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        staged = Path(tmp) / result.name
        shutil.copyfile(result, staged)
        if digest(staged) != sha:
            raise ValueError('APK changed during import')
        staged.replace(target)
        record = Path(tmp) / 'build.json'
        record.write_text(json.dumps(dict(app=app, original=str(source.relative_to(root)),
                                         input_sha256=source.parent.name, sha256=sha), indent=2))
        record.replace(folder / 'build.json')
    return target
