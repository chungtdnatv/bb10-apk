"""Offline regression checks for the isolated browser preview."""
from pathlib import Path
from zipfile import ZipFile
import sys
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
xml = ET.parse(root / 'bar-descriptor.xml')
assert [p.text for p in xml.findall('{*}permission')] == ['run_native', 'access_shared', 'access_internet']
qml = (root / 'assets/main.qml').read_bytes()
code = b'\n'.join(p.read_bytes() for p in (root / 'src').glob('*')) + qml
for forbidden in (b'QProcess', b'fbcore', b'fblogin', b'127.0.0.1', b'WebView',
                  b'TextField', b'TextArea', b'XMLHttpRequest'):
    assert forbidden not in code, forbidden
assert code.count(b'setUri(') == 1
assert b'req.setUri(QUrl("https://www.facebook.com/"));' in code
assert b'req.setTarget("sys.browser");' in code
assert b'pairingRelay: "https://REPLACE_WITH_YOUR_VERCEL_DOMAIN"' in qml
assert b'c_user' not in code and b'xs=' not in code
assert qml.count(b'browserBridge.openFacebook()') == 1
assert b'onClicked:' in qml
if len(sys.argv) > 1:
    with ZipFile(sys.argv[1]) as bar:
        expected = {'META-INF/MANIFEST.MF', 'native/bar-descriptor.xml', 'native/icon.png',
                    'native/assets/main.qml', 'native/assets/.assets.index', 'native/Facebook10Preview.so'}
        for asset in ['UpdateSheet.qml', 'certs/cacert.pem', 'certs/LICENSE.txt']:
            expected.add('native/assets/' + asset)
            assert bar.read('native/assets/' + asset) == (root/'assets'/asset).read_bytes()
        assert sorted(bar.namelist()) == sorted(expected)
        assert bar.read('native/assets/main.qml') == qml
        actions = [line for line in bar.read('META-INF/MANIFEST.MF').splitlines()
                   if b'Actions:' in line]
        assert sorted(actions) == [b'Entry-Point-System-Actions: run_native', b'Entry-Point-User-Actions: access_shared,access_internet'], actions
print('Browser preview checks passed')
