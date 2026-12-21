#include "Study.hpp"

static void init(Db &db){
    db.exec("CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY,deck TEXT NOT NULL,front TEXT NOT NULL,back TEXT NOT NULL,"
            "due INTEGER DEFAULT 0,last INTEGER DEFAULT 0,s REAL DEFAULT 0,d REAL DEFAULT 5,origin TEXT UNIQUE,media TEXT DEFAULT '');"
            "CREATE INDEX IF NOT EXISTS queue ON items(deck,due);"
            "CREATE TABLE IF NOT EXISTS log(seq INTEGER PRIMARY KEY,item INTEGER,at INTEGER,grade INTEGER,due INTEGER,last INTEGER,s REAL,d REAL);"
            "CREATE INDEX IF NOT EXISTS daily ON log(at);");
}
// The marker and the cards commit together. Stable origins match our APKG exports.
static void seed(Db &db,const QString &file){
    db.exec("CREATE TABLE IF NOT EXISTS bundled(version INTEGER PRIMARY KEY)");
    if(Query(db,"SELECT 1 FROM bundled WHERE version=1").next()||!db.error.isEmpty())return;
    QFile data(file);
    if(!data.open(QIODevice::ReadOnly)){db.error="Cannot read starter.tsv";return;}
    Transaction tx(db);
    Query add(db,"INSERT OR IGNORE INTO items(origin,deck,front,back) VALUES(?,?,?,?)");
    int count=0;
    while(!data.atEnd()&&db.error.isEmpty()){
        QStringList fields=QString::fromUtf8(data.readLine()).trimmed().split('\t');
        if(fields.size()!=4||fields.contains(QString())){db.error="Invalid starter row";return;}
        add.arg(1,fields[0]+":0").arg(2,fields[1]).arg(3,fields[2]).arg(4,fields[3]).next();
        if(!db.error.isEmpty())return;
        sqlite3_reset(add.s);
        ++count;
    }
    if(!db.error.isEmpty())return;
    if(count!=668){db.error="Incomplete starter deck";return;}
    db.exec("INSERT INTO bundled VALUES(1)");
    tx.commit();
}

static QString mediaUrl(QString name, QString dir){
    name=QUrl::fromPercentEncoding(name.toUtf8());
    if(dir.isEmpty()||name.isEmpty()||name.contains('/')||name.contains('\\')||name.startsWith('.'))return QString();
    QString path=dir+"/"+name;
    return QFileInfo(path).isFile()?QUrl::fromLocalFile(path).toString():QString();
}
// Only emit a small, balanced subset understood by Cascades labels.
static QString formatted(QString text){
    QString out="<html>";
    QStringList stack;
    QRegExp tag("<[^>]*>");
    int pos=0;
    while(pos<text.size()){
        int start=tag.indexIn(text,pos);
        QString chunk=text.mid(pos,start<0?-1:start-pos);
        out+=chunk.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")
                  .replace("&amp;lt;","&lt;").replace("&amp;gt;","&gt;").replace("&amp;amp;","&amp;")
                  .replace("&amp;nbsp;"," ").replace("&amp;quot;","&quot;").replace("&amp;#39;","'").replace("\n","<br/>");
        if(start<0)break;
        QString name=tag.cap(0).mid(1,tag.matchedLength()-2).toLower().trimmed();
        name.replace("strong","b").replace("em","i");
        if((name=="b"||name=="i"||name=="u")&&stack.size()<10){
            stack<<name;out+="<"+name+">";
        }else if(!stack.isEmpty()&&name=="/"+stack.last()){
            out+="</"+stack.takeLast()+">";
        }
        pos=start+tag.matchedLength();
    }
    while(!stack.isEmpty())out+="</"+stack.takeLast()+">";
    return out+"</html>";
}
static void face(QVariantMap &r,QString key,QString html,QString dir){
    QRegExp pic("<img[^>]*src=[\"']([^\"']+)[\"']",Qt::CaseInsensitive);
    QRegExp sound("\\[sound:([^\\]]+)\\]",Qt::CaseInsensitive);
    if(pic.indexIn(html)>=0)r[key+"Image"]=mediaUrl(pic.cap(1),dir);
    if(sound.indexIn(html)>=0)r[key+"Audio"]=mediaUrl(sound.cap(1),dir);
    html.remove(sound);
    html.replace(QRegExp("<(br\\s*/?|/p|/div)>",Qt::CaseInsensitive),"\n");
    r[key+"Html"]=formatted(html);
    html.remove(QRegExp("<[^>]*>"));
    r[key]=html.replace("&lt;","<").replace("&gt;",">").replace("&nbsp;"," ").replace("&quot;","\"").replace("&#39;","'").replace("&amp;","&").trimmed();
}
static QVariantMap failure(QString message){QVariantMap r;r["error"]=message;return r;}
QVariantMap request(QString home,QString action,QVariantMap o){
    QVariantMap r;
    {
        Db db(home+"/study.db");
        init(db);if(!db.error.isEmpty())return failure(db.error);
        if(action=="decks" && o.contains("starter")){
            seed(db,o["starter"].toString());
            if(!db.error.isEmpty())r["warning"]=db.error;
            db.error.clear(); // Keep existing user decks accessible if the bundle is missing.
        }
        QString deck=o["deck"].toString().trimmed();
        int id=o["id"].toInt(), grade=o["grade"].toInt();
        double now=QDateTime::currentDateTime().toTime_t();
        if(action=="save"){
            QString a=o["front"].toString(),b=o["back"].toString();
            if(deck.isEmpty()||a.trimmed().isEmpty()||b.trimmed().isEmpty()) return failure(QString::fromUtf8("Điền bộ thẻ và cả hai mặt."));
            Query q(db,id?"UPDATE items SET deck=?,front=?,back=? WHERE id=?":"INSERT INTO items(deck,front,back) VALUES(?,?,?)");
            q.arg(1,deck).arg(2,a).arg(3,b);
            if(id)q.arg(4,id);
            q.next();
            if(!sqlite3_changes(db.h))return failure(QString("Card not found"));
        }else if(action=="rate"){
            Transaction t(db);
            if(grade<1||grade>4)return failure(QString("Invalid grade"));
            Query q(db,"SELECT s,d,last FROM items WHERE id=? AND due<=?");
            if(!q.arg(1,id).arg(2,now).next())return failure(QString("Card not due"));
            Plan p(grade,q.num(0),q.num(1),q.num(2)?int(now-q.num(2)):0,o.value("fsrs",true).toBool());
            Query(db,"INSERT INTO log(item,at,grade,due,last,s,d) SELECT id,?,?,due,last,s,d FROM items WHERE id=?")
                .arg(1,now).arg(2,grade).arg(3,id).next();
            Query(db,"UPDATE items SET due=?,last=?,s=?,d=? WHERE id=?").arg(1,now+p.seconds).arg(2,now).arg(3,p.stability).arg(4,p.difficulty).arg(5,id).next();
            t.commit();
        }else if(action=="undo"){
            Transaction t(db);
            Query q(db,"SELECT seq,item,due,last,s,d FROM log ORDER BY seq DESC LIMIT 1");
            if(!q.next())return failure(QString::fromUtf8("Chưa có lượt ôn."));
            Query(db,"UPDATE items SET due=?,last=?,s=?,d=? WHERE id=?").arg(1,q.num(2)).arg(2,q.num(3)).arg(3,q.num(4)).arg(4,q.num(5)).arg(5,q.num(1)).next();
            Query(db,"DELETE FROM log WHERE seq=?").arg(1,q.num(0)).next();
            r["id"]=int(q.num(1)); t.commit();
        }else if(action=="next"||action=="get"){
            Query q(db,action=="get"?"SELECT id,deck,front,back,media,s,d,last FROM items WHERE id=?":
                "SELECT id,deck,front,back,media,s,d,last FROM items WHERE deck=? AND due<=? ORDER BY due=0,due,id LIMIT 1");
            if(action=="get")q.arg(1,id);else q.arg(1,deck).arg(2,now);
            if(q.next()){
                r["id"]=int(q.num(0));r["deck"]=q.str(1);r["a"]=q.str(2);r["b"]=q.str(3);
                QString dir=q.str(4).isEmpty()?QString():home+"/"+q.str(4);
                face(r,"front",q.str(2),dir);face(r,"back",q.str(3),dir);
                for(int g=1;g<=4;g++){
                    Plan p(g,q.num(5),q.num(6),q.num(7)?int(now-q.num(7)):0,o.value("fsrs",true).toBool());
                    r["g"+QString::number(g)]=p.seconds<86400?QString::number(p.seconds/60)+"m":QString::number(p.seconds/86400)+"d";
                }
            }
        }else if(action=="practice"){
            // Sample IDs first to avoid sorting large HTML fields in memory.
            Query q(db,"SELECT front,back FROM items WHERE id IN (SELECT id FROM items WHERE deck=? ORDER BY random() LIMIT 40) AND length(front)<=1024 AND length(back)<=1024");
            q.arg(1,deck);
            QVariantList rows;
            while(q.next()){
                QVariantMap text;
                face(text,"front",q.str(0),QString());
                face(text,"back",q.str(1),QString());
                QString a=text["front"].toString(),b=text["back"].toString();
                if(a.isEmpty()||b.isEmpty()||a.size()>160||b.size()>160)continue;
                QVariantMap pair;pair["a"]=a;pair["b"]=b;rows<<pair;
            }
            r["rows"]=rows;
        }else if(action=="backup"){
            QString path=o["path"].toString()+"/Anki10-"+QDateTime::currentDateTime().toString("yyyyMMdd-hhmmss-zzz")+".sqlite";
            if(QFile::exists(path))return failure(QString("Already exists"));
            Db target(path);
            if(!target.error.isEmpty())return failure(target.error);
            sqlite3_backup *copy=sqlite3_backup_init(target.h,"main",db.h,"main");
            if(!copy)return failure(QString("Backup unavailable"));
            int status=sqlite3_backup_step(copy,-1);
            if(sqlite3_backup_finish(copy)!=SQLITE_OK||status!=SQLITE_DONE){QFile::remove(path);return failure(QString("Backup failed"));}
            r["file"]=QFileInfo(path).fileName();
        }else{
            QVariantList rows;
            if(action=="decks"){
                Query q(db,"SELECT deck,count(*),sum(due=0),sum(due>0 AND due<=? AND due-last<86400),sum(due<=? AND due-last>=86400) FROM items GROUP BY deck ORDER BY deck COLLATE NOCASE");
                q.arg(1,now).arg(2,now);
                while(q.next()){
                    QVariantMap row;row["title"]=q.str(0);row["total"]=int(q.num(1));
                    row["fresh"]=int(q.num(2));row["learn"]=int(q.num(3));row["review"]=int(q.num(4));rows<<row;
                }
                Query daily(db,"SELECT count(*) FROM log WHERE at>=?");
                daily.arg(1,QDateTime(QDate::currentDate(),QTime(0,0)).toTime_t()).next();r["today"]=int(daily.num(0));
            }else if(action=="stats"){
                Query q(db,"SELECT date(at,'unixepoch','localtime'),count(*),sum(grade>1) FROM log GROUP BY 1 ORDER BY 1 DESC LIMIT 90");
                while(q.next()){
                    QVariantMap row;row["title"]=q.str(0);row["detail"]=q.str(1)+QString::fromUtf8(" lượt  ·  ")+QString::number(int(100*q.num(2)/q.num(1)))+"%"+QString::fromUtf8(" nhớ");rows<<row;
                }
            }else if(action=="search"){
                Query q(db,"SELECT id,deck,substr(front,1,140) FROM items WHERE deck LIKE ?1 OR front LIKE ?1 OR back LIKE ?1 ORDER BY id DESC LIMIT 100");
                q.arg(1,"%"+o["term"].toString()+"%");
                while(q.next()){
                    QVariantMap row;row["id"]=int(q.num(0));row["title"]=q.str(2);row["detail"]=q.str(1);rows<<row;
                }
            }
            r["rows"]=rows;
        }
        if(!db.error.isEmpty())return failure(db.error);
    }
    return r;
}
