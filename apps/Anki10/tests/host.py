import json, os, sqlite3, subprocess, tempfile, zipfile
from pathlib import Path
run = subprocess.check_call
qt = Path(os.environ.get("ANKI_QT_INCLUDE", "/usr/include/x86_64-linux-gnu/qt5"))
if not qt.is_dir() and Path("../../.tools/qt5/QtCore").is_dir():
    qt = Path("../../.tools/qt5")
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    with sqlite3.connect(root/"col") as db:
        db.executescript("""create table col(decks);create table cards(did,nid,ord);
        create table notes(id,guid,flds);insert into cards values(13,1,0);""")
        db.execute("insert into col values(?)",(json.dumps({"13":{"name":"Imported"}}),))
        db.execute("insert into notes values(1,'abc',?)",('{{c1::Paris::city}}<img src="p.jpg">\x1f[sound:audio.mp3]',))
    db.close()
    with zipfile.ZipFile(root/"study.apkg","w",zipfile.ZIP_DEFLATED) as z:
        z.write(root/"col","collection.anki2")
        z.writestr("media",json.dumps({"0":"p.jpg","1":"audio.mp3","2":"../escaped.mp3"}))
        for i in range(3): z.writestr(str(i),"test")
    for name,entry in [("bad","collection.anki2"),("new","collection.anki21b")]:
        with zipfile.ZipFile(root/(name+".apkg"),"w") as z: z.writestr(entry,"unsupported")
    objs=[]
    for f in ("ioapi","unzip"):
        objs.append(root/(f+".o"))
        run(["gcc","-DUSE_FILE32API","-DNOUNCRYPT","-c","src/minizip/"+f+".c","-o",objs[-1]])
    run(["g++","-std=c++14","-DHOST_TEST","-fPIC","-I"+str(qt),"-I"+str(qt/"QtCore"),"-Isrc","src/Study.cpp","src/Import.cpp",*objs,"tests/host.cpp","-lsqlite3","-lz","-l:libQt5Core.so.5","-o",root/"test"])
    run([root/"test",root])
