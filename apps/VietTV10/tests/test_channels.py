#!/usr/bin/env python3
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
playlist = (ROOT / 'data/filtedvn.m3u').read_text(encoding='utf-8-sig')
urls = [l.strip() for l in playlist.splitlines() if l.strip() and not l.startswith('#')]
match = re.fullmatch(r'var channels = (.*);\n', (ROOT / 'assets/channels.js').read_text(encoding='utf-8'))
assert match, 'channels.js must contain generated channel data'
channels = json.loads(match.group(1))

assert len(urls) == 91, f'expected 91 vetted stream URLs, got {len(urls)}'
assert len({c['id'] for c in channels}) == len(channels), 'channel IDs must be unique'
imported = [c['url'] for c in channels] + [u for c in channels for u in c['alts']]
assert sorted(imported) == sorted(urls), 'every playlist URL must be imported exactly once (primary or fallback)'
for c in channels:
    assert c['name'] and c['badge'] and c['group'], 'name/badge/group required'
    assert c['url'].startswith(('http://', 'https://')), c['url']
    assert re.fullmatch(r'asset:///logos/' + c['id'] + r'\.png', c['logo']), 'logo required: ' + c['name']
    assert (ROOT / 'assets/logos' / (c['id'] + '.png')).stat().st_size > 200, c['name']
    assert re.fullmatch(r'#[0-9a-f]{6}', c['logoBg']), c['name']
assert len(list((ROOT / 'assets/logos').glob('*.png'))) == len(channels), 'stale logo files'

# Channel groups: national first, then local; the "NN-" prefix sorts them in TvController::groups().
groups = []
for c in channels:
    if c['group'] not in groups: groups.append(c['group'])
assert groups == sorted(groups), 'channel data must be stored in group order'
assert all(re.fullmatch(r'\d\d-[^\d-].+', g) for g in groups), groups
names = {c['name']: c['group'] for c in channels}
assert all(names[n].startswith('01-') for n in ('VTV1 HD', 'VTV3', 'VTV9 HD')), 'VTV channels are national'
assert all(names[n].startswith('02-') for n in ('Cần Thơ TV1', 'Đà Nẵng TV1', 'Hà Giang TV')), 'provincial stations are local'

# The browser shows the title without the ordering prefix (guide.js).
browser = (ROOT / 'assets/ChannelBrowser.qml').read_text(encoding='utf-8')
logic = (ROOT / 'assets/guide.js').read_text(encoding='utf-8')
assert 'import "guide.js"' in browser, 'ChannelBrowser must share guide.js'
assert re.search(r'function groupName\(name\)[\s\S]*substring\(3\)', logic), 'group titles must drop the NN- prefix'
assert 'GuideLogic.groupName' in browser
print('PASS: %d channels (%d stream URLs), %d groups, bundled logos' % (len(channels), len(urls), len(groups)))
