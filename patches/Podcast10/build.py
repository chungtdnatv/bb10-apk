"""Apply the subtitle UI only to the exact development BAR provided by the user."""
import base64,hashlib,sys,zipfile,subprocess,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]
sys.path.insert(0,str(root))
from bb10kit.bar import verify
from bb10kit.manifest import test_version_id
src,dst=map(Path,sys.argv[1:])
if src.resolve()==dst.resolve() or hashlib.sha256(src.read_bytes()).hexdigest()!='5f174c0219b2b9f747451acc8d097e39ed853e620a46e653f1f1f64e9eb20b29':
    raise ValueError('Expected original Podcast10 0.1.0.57 and a different output path')
print(verify(src))
with zipfile.ZipFile(src) as z:
    entries=z.infolist()
    files={e.filename:z.read(e) for e in entries}
mf='META-INF/MANIFEST.MF'
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError(a)
    return s.replace(a,b)
def digest(b):
    return base64.urlsafe_b64encode(hashlib.sha512(b).digest()).rstrip(b'=')
def update(name,s):
    old=files[name]
    files[name]=s.encode()
    files[mf]=replace(files[mf],digest(old),digest(files[name]))
def qml(name,*changes):
    key='native/assets/'+name
    s=files[key].decode()
    for a,b in changes:s=replace(s,a,b)
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/name
        path.write_text(s)
        subprocess.run([root/'.tools/qmllint',path],check=True)
    update(key,s)
js=(here/'subtitles.js').read_text().replace('clock(','ccClock(').replace('function parse(','function ccParse(').replace('function at(','function ccAt(')
controls=(here/'controls.inc').read_text().replace('Captions.at(','playerPage.ccAt(').replace('Captions.parse(','playerPage.ccParse(')
marker='    actions: ['
art='            // Keep the real artwork'
qml('PlayerPage.qml',('import bb.cascades 1.4','import bb.cascades 1.4\nimport bb.cascades.pickers 1.0'),
    (marker,js+'\n'+controls+'\n'+marker),(art,(here/'panel.inc').read_text()+'\n'+art),
    ('visible: playerController.artworkPath.length > 0\n                preferredHeight:', 'visible: !playerPage.ccOn && !playerPage.ccMenu && playerController.artworkPath.length > 0\n                preferredHeight:'))
qml('EpisodePage.qml',('signal playerRequested()','signal playerRequested(variant sourceItem)'),('episodePage.playerRequested()','episodePage.playerRequested(item)'))
for component in ['PodcastPage.qml','DownloadsPage.qml','EpisodeSearchPage.qml']:
    extra=[('onTriggered: page.playerRequested()', 'onTriggered: page.playerRequested(null)')] if component=='PodcastPage.qml' else []
    qml(component,('signal playerRequested()', 'signal playerRequested(variant sourceItem)'),*extra,
        ('page.playerRequested()', 'page.playerRequested(item)'))
qml('main.qml',('    id: navigation','    id: navigation\n    property string lastCaptionEpisode: ""\n    property string lastCaptionUrl: ""'),('function openPlayer() {','function openPlayer(sourceItem) {'),
    ('var page = playerDefinition.createObject()','var page = playerDefinition.createObject()\n        if(page){\n            if(sourceItem||navigation.lastCaptionEpisode!==page.ccEpisode){\n                navigation.lastCaptionEpisode=page.ccEpisode\n                var transcript=sourceItem?page.ccTranscript(sourceItem):({url:""})\n                navigation.lastCaptionUrl=transcript.url?page.ccSource(transcript.url,transcript.type):""\n            }\n            page.ccUrl=navigation.lastCaptionUrl\n            if(page.ccUrl)page.loadCaptions(page.ccUrl)\n        }'),
    ('            navigation.openPlayer()\n    }\n\n    function queueInboxEpisode','            navigation.openPlayer(item)\n    }\n\n    function queueInboxEpisode'))
creditAnchor='            Label {\n                horizontalAlignment: HorizontalAlignment.Center\n                topMargin: 26\n                text: "Independent community project for BlackBerry 10."'
qml('AboutPage.qml',(creditAnchor,(here/'credits.inc').read_text()+creditAnchor))
desc='native/bar-descriptor.xml'
update(desc,replace(files[desc].decode(),'<buildId>57</buildId>','<buildId>60</buildId>'))
files[mf]=files[mf].replace(b'0.1.0.57',b'0.1.0.60').replace(test_version_id('0.1.0.57').encode(),test_version_id('0.1.0.60').encode())
with zipfile.ZipFile(dst,'w') as z:
    for e in entries:z.writestr(e,files[e.filename])
print(verify(dst))
with zipfile.ZipFile(src) as before,zipfile.ZipFile(dst) as after:
    changed=[n for n in before.namelist() if before.read(n)!=after.read(n)]
    print('Changed',changed)
    assert len(changed)==9 and all(n.endswith(('.qml','.xml','.MF')) for n in changed)
print(hashlib.sha256(dst.read_bytes()).hexdigest())
