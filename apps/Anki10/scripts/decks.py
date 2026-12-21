"""Generate bundled TSV. Optional --apkg DIR exports two Anki-compatible packages."""
from pathlib import Path
import argparse
import hashlib

root = Path(__file__).resolve().parents[1]
def rows(file):
    for line in (root/'data'/file).read_text().splitlines():
        yield line.split('\t')

def cards():
    for key,topic,en,ja,kana,vi in rows('words.tsv'):
        yield 'en-'+key, 'Anh · '+topic, en, vi
        yield 'ja-'+key, 'Nhật · '+topic, ja, (kana+'<br>' if kana else '')+vi
    for i,(latin,hira,kata) in enumerate(rows('kana.tsv')):
        latin = {'ji(da)':'ji (di)', 'zu(da)':'zu (du)', 'wo':'wo · đọc là o khi làm trợ từ'}.get(latin,latin)
        kind = 'cơ bản' if i<71 else 'âm ghép'
        for script,char,pair in [('Hiragana',hira,kata),('Katakana',kata,hira)]:
            yield 'ja-'+script+'-'+char, 'Nhật · '+script+' '+kind,char,latin+'<br>'+pair

def generate():
    result=[]
    for key,deck,front,back in cards():
        guid=hashlib.sha256(('anki10-v1-'+key).encode()).hexdigest()[:16]
        result.append((guid,deck,front,back))
    assert len(result)==len({r[0] for r in result})==len({r[1:3] for r in result})==668
    assert all(all(r) and not any(x in ''.join(r) for x in '\n\t') for r in result)
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--apkg',type=Path)
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    data=generate()
    text=''.join('\t'.join(r)+'\n' for r in data)
    path=root/'assets/starter.tsv'
    if args.check:
        assert path.read_text()==text
    else:
        path.write_text(text)
    if args.apkg:
        import genanki
        args.apkg.mkdir(parents=True,exist_ok=True)
        for prefix,lang in [('Anh','English'),('Nhật','Japanese')]:
            decks={}
            for guid,name,front,back in data:
                if not name.startswith(prefix):continue
                if name not in decks:
                    number=int(hashlib.sha256(name.encode()).hexdigest()[:7],16)+1700000000
                    decks[name]=genanki.Deck(number,name)
                decks[name].add_note(genanki.Note(model=genanki.BASIC_MODEL,guid=guid,fields=[front,back]))
            genanki.Package(list(decks.values())).write_to_file(str(args.apkg/f'Anki10-{lang}.apkg'))
