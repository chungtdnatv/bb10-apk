#!/usr/bin/env python3
"""Regenerate assets/channels.js and assets/logos/ from data/filtedvn.m3u.

Logos come from the iptv-org database (matched through the playlist's tvg-id) and
are bundled in the BAR, so the device never needs to fetch artwork.

Usage: python scripts/import_playlist.py [playlist.m3u]
"""
import hashlib
import io
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PLAYLIST = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data/filtedvn.m3u'
LOGO_DIR = ROOT / 'assets/logos'
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36 VietTV10-importer'}

NAMES = {
    'CanThoTV2.vn': 'Cần Thơ TV2', 'DienBienTV.vn': 'Điện Biên TV', 'LangSonTV.vn': 'Lạng Sơn TV',
    'NgheAnTV.vn': 'Nghệ An TV', 'QuangNamTV.vn': 'Quảng Nam TV', 'HaGiangTV.vn': 'Hà Giang TV',
    'BinhThuanTV.vn': 'Bình Thuận TV', 'DongNaiTV1.vn': 'Đồng Nai TV1', 'DongNaiTV2.vn': 'Đồng Nai TV2',
    'VinhLongTV1.vn': 'Vĩnh Long TV1', 'VinhLongTV5.vn': 'Vĩnh Long TV5', 'AnGiangTV1.vn': 'An Giang TV1',
    'MusicBox.vn': 'Music Box', 'HTVCPureVietnamese.vn': 'HTVC Thuần Việt',
    'HTVCTravelandLife.vn': 'HTVC Du lịch & Cuộc sống', 'ONVieGiaiTri.vn': 'ON Vie Giải Trí',
    'DaNangTV1.vn': 'Đà Nẵng TV1', 'DaNangTV2.vn': 'Đà Nẵng TV2', 'CanThoTV.vn': 'Cần Thơ TV1',
    'CanThoTV3.vn': 'Cần Thơ TV3', 'CaMauTV.vn': 'Cà Mau TV', 'ONSports.vn': 'ON Sports HD',
}

# Binh Thuan merged into Lam Dong; the playlist stream is Lam Dong TV2.
LOGO_ALIAS = {'BinhThuanTV.vn': 'LamDongTV.vn'}


def fetch(url):
    for attempt in range(5):  # Wikimedia answers 429 when logos are fetched back to back
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=dict(UA, Referer='https://logos.fandom.com/') if 'wikia' in url else UA), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 4: raise
            time.sleep(6 * (attempt + 1))


# Stations by owner/kind of broadcaster. TvController::groups() sorts names, so the
# numeric prefix fixes the order (Quoc gia, Dia phuong, pay-TV networks, news, shows);
# ChannelBrowser.qml strips "NN-" for display.
GROUPS = {
    'VTV': '01-Truyền hình Quốc gia (VTV)',
    'LOCAL': '02-Truyền hình Địa phương',
    'HTV': '03-HTV & HTVC (TP.HCM)',
    'ON': '04-ON / VTVcab',
    'SCTV': '05-SCTV',
    'NEWS': '06-Tin tức & Thời sự',
    'ENT': '07-Giải trí & Ca nhạc',
}


def group(tid):
    if tid.startswith('VTV'): return GROUPS['VTV']
    if tid.startswith('HTV'): return GROUPS['HTV']
    if tid.startswith('ON'): return GROUPS['ON']
    if tid.startswith('SCTV'): return GROUPS['SCTV']
    if tid in ('AnNinhTV.vn',): return GROUPS['NEWS']
    if tid in ('BoxHits.vn', 'MusicBox.vn', 'TVBVietnam.vn', 'YouTV.vn', 'HiTV.vn'): return GROUPS['ENT']
    return GROUPS['LOCAL']


def parse(text):
    entries, info = [], None
    for line in text.splitlines():
        line = line.strip()
        if line.startswith('#EXTINF:'): info = line
        elif line and not line.startswith('#') and info:
            tid = re.search(r'tvg-id="([^"@]+)', info).group(1)
            title = info.rsplit(',', 1)[-1].strip()
            height = re.search(r'\((\d{3,4})[pi]\)', title)
            flags = re.findall(r'\[([^\]]+)\]', title)
            entries.append(dict(tid=tid, title=title, url=line, height=int(height.group(1)) if height else 0,
                                geo=any('Geo' in f for f in flags), part=any('24/7' in f for f in flags)))
            info = None
    return entries


def prepare_logo(raw, out):
    img = Image.open(io.BytesIO(raw)).convert('RGBA')
    box = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if box: img = img.crop(box)
    img.thumbnail((144, 90), Image.LANCZOS)
    px = [(r * .299 + g * .587 + b * .114) / 255 for r, g, b, a in img.get_flattened_data() if a > 128]
    bright = bool(px) and sum(px) / len(px) > .8
    img.save(out, optimize=True)
    return '#1b2a3d' if bright else '#f4f7fa'


def main():
    entries = parse(PLAYLIST.read_text(encoding='utf-8-sig'))
    logos = {}
    for item in json.loads(fetch('https://iptv-org.github.io/api/logos.json')):
        logos.setdefault(item['channel'], []).append(item)
    merged = {}
    for e in entries:
        merged.setdefault(e['tid'], []).append(e)
    # Group order (TvController::groups() sorts by the NN- prefix), then channel number.
    def rank(tid):
        name = NAMES.get(tid) or merged[tid][0]['title']
        number = re.search(r'(\d+)', name)
        key = (group(tid), 90 + ['Plus', 'Thuần', 'Du lịch'].index(next(w for w in ('Plus', 'Thuần', 'Du lịch') if w in name))
               if name.startswith('HTVC') else int(number.group(1)) if number else 0, name)
        return key
    order = sorted(merged, key=rank)
    LOGO_DIR.mkdir(parents=True, exist_ok=True)
    for old in LOGO_DIR.glob('*.png'): old.unlink()
    channels, missing = [], []
    for tid in order:
        sources = sorted(merged[tid], key=lambda e: (e['part'] or e['geo'], -e['height']))
        best = sources[0]
        base = tid.split('.')[0]
        name = NAMES.get(tid) or re.sub(r'\s*(\(.*?\)|\[.*?\])', '', best['title']).strip()
        cid = hashlib.sha1(tid.encode()).hexdigest()[:16]
        notes = []
        if all(s['geo'] for s in sources): notes.append('Hạn chế khu vực')
        if all(s['part'] for s in sources): notes.append('Không phát 24/7')
        row = dict(id=cid, name=name, badge=re.sub(r'[^A-Z0-9]', '', unicodedata.normalize('NFKD', name).upper())[:4] or base[:4].upper(),
                   group=group(tid), quality=('%dP' % best['height']) if best['height'] else '', note=' • '.join(notes),
                   url=best['url'], alts=[s['url'] for s in sources[1:]], logo='', logoBg='')
        for cand in logos.get(tid, []) + logos.get(LOGO_ALIAS.get(tid, ''), []):
            try:
                row['logoBg'] = prepare_logo(fetch(cand['url']), LOGO_DIR / (cid + '.png'))
                row['logo'] = 'asset:///logos/%s.png' % cid
                break
            except Exception as error:
                print('logo failed', tid, cand['url'], error, file=sys.stderr)
        if not row['logo']: missing.append(tid)
        channels.append(row)
    (ROOT / 'assets/channels.js').write_text('var channels = ' + json.dumps(channels, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('%d channels from %d stream URLs; %d without logo %s' % (
        len(channels), len(entries), len(missing), missing))


if __name__ == '__main__':
    main()
