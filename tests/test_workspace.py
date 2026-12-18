import contextlib
import io
import json
from pathlib import Path
import shutil
import tempfile
import unittest
import zipfile

import bb10
from bb10kit import workspace as ws

ROOT = Path(__file__).resolve().parents[1]
BAR = ROOT / 'builds/hello10/Hello10-1.0.0.1-credits-unsigned.bar'


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.project = self.root / 'apps/Hello10'
        shutil.copytree(ROOT / 'apps/Hello10', self.project, ignore=shutil.ignore_patterns('build'))
        self.qml = self.project / 'assets/main.qml'
        self.cfg = bb10.config(self.project)

    def test_build_requires_explicit_app(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            bb10.main(['build'])

    def test_duplicate_identifier_or_name(self):
        for name, package in [('hello10','org.test.Other'), ('Other','com.example.Hello10')]:
            with self.assertRaises(ValueError):
                ws.unique(self.root, name, package)

    def test_wrong_project_output(self):
        with self.assertRaises(ValueError):
            ws.preflight(self.project, dict(self.cfg, output='build/Other-unsigned.bar'))

    def test_startup_failures(self):
        for text in ['', 'NavigationPane { onPopTransitionStarted: {} }', 'import "Lost.js" as Lost']:
            self.qml.write_text(text)
            with self.assertRaises(ValueError):
                ws.preflight(self.project, self.cfg)
        self.qml.unlink()
        with self.assertRaises(ValueError):
            ws.preflight(self.project, self.cfg)

    def test_wrong_app_and_stale_ui(self):
        with self.assertRaisesRegex(ValueError, 'Wrong app'):
            ws.check_bar(ROOT / 'apps/Teams10', BAR)
        self.qml.write_text('Page {}')
        with self.assertRaisesRegex(ValueError, 'Stale packaged UI'):
            ws.check_bar(self.project, BAR)

    def test_archived_build(self):
        report = ws.check_bar(self.project, BAR)
        output = ws.archive(self.root, BAR, report)
        self.assertEqual(output.parent.name, ws.digest(BAR))
        self.assertEqual(json.loads((output.parent/'build.json').read_text()), report)
        self.assertEqual(next(ws.catalog(self.root, 'build'))['sha256'], ws.digest(BAR))

    def test_native_source_changed_after_build(self):
        report = ws.check_bar(self.project, BAR)
        report['app_sources_sha256'] = ws.fingerprint(self.project)
        output = ws.archive(self.root, BAR, report)
        ws.check_bar(self.project, output)
        (self.project/'src/main.cpp').write_text('// a different build')
        with self.assertRaisesRegex(ValueError, 'sources differ'):
            ws.check_bar(self.project, output)

    def test_source_scope(self):
        before = ws.fingerprint(self.project)
        (self.project/'build').mkdir()
        (self.project/'build/other.qml').write_text('ignored')
        self.assertFalse(list(ws.locate(self.project,'other.qml')))
        self.assertEqual(before,ws.fingerprint(self.project))
        self.qml.write_text('changed')
        self.assertNotEqual(before,ws.fingerprint(self.project))

    def test_originals_and_results(self):
        src = self.root/'in.apk'
        out = self.root/'out.apk'
        for f in [src,out]:
            with zipfile.ZipFile(f,'w') as z:
                z.writestr('AndroidManifest.xml', f.name)
        result = ws.archive_apk(self.root,'Sample',src,out)
        self.assertEqual(result.read_bytes(), out.read_bytes())
        self.assertEqual(ws.store_original(self.root,'Sample',src).read_bytes(),src.read_bytes())
        self.assertEqual(len(list(ws.catalog(self.root,'original'))),1)
        with self.assertRaises(ValueError):
            ws.store_original(self.root,'../Sample',src)
