#include <cstdarg>
#ifdef __QNXNTO__
namespace std { using ::va_list; }
#endif
#include "Study.hpp"
#include "minizip/unzip.h"
#ifdef HOST_TEST
#include <QJsonDocument>
static QVariantMap json(QByteArray b){return QJsonDocument::fromJson(b).object().toVariantMap();}
#else
#include <bb/data/JsonDataAccess>
static QVariantMap json(QByteArray b){bb::data::JsonDataAccess j;return j.loadFromBuffer(b).toMap();}
#endif

struct Package {
    QString error;
    unzFile z;
    qint64 left;
    Package(QString file):z(unzOpen(QFile::encodeName(file))),left(256*1024*1024){
        if(!z)error= QString::fromUtf8("Không đọc được APKG.");
    }
    ~Package(){if(z)unzClose(z);}
    bool has(const char *key){return unzLocateFile(z,key,1)==UNZ_OK;}
    void fail(QString e){error=e;}
    void extract(QIODevice &out,int limit){
        unz_file_info info;
        if(unzGetCurrentFileInfo(z,&info,0,0,0,0,0,0)!=UNZ_OK||info.uncompressed_size>unsigned(limit)||unzOpenCurrentFile(z)!=UNZ_OK)
            return fail(QString::fromUtf8("Tệp quá lớn hoặc bị lỗi."));
        char buffer[16384]; int read;
        while((read=unzReadCurrentFile(z,buffer,sizeof buffer))>0){
            left-=read;limit-=read;
            if(left<0||limit<0||out.write(buffer,read)!=read)return fail(QString("Extraction limit or disk full"));
        }
        if(unzCloseCurrentFile(z)!=UNZ_OK||read<0)return fail(QString("Invalid ZIP data"));
    }
    void media(QString dir){
        if(!has("media"))return;
        QBuffer file;file.open(QIODevice::WriteOnly);extract(file,4*1024*1024);
        if(!error.isEmpty())return;
        QVariantMap map=json(file.data());
        if(map.size()>20000)return fail(QString("Media limit"));
        if(!QDir().mkpath(dir))return fail(QString("Media directory"));
        QRegExp supported(".+\\.(png|jpg|jpeg|gif|mp3|wav|m4a|aac)",Qt::CaseInsensitive);
        if(unzGoToFirstFile(z)!=UNZ_OK)return;
        do {
            char key[64]={0};unz_file_info info;
            if(unzGetCurrentFileInfo(z,&info,key,63,0,0,0,0)!=UNZ_OK||info.size_filename>=63)continue;
            QString name=map.value(QString::fromLatin1(key)).toString();
            if(!supported.exactMatch(name)||name.startsWith('.')||name.contains('/')||name.contains('\\')||name.contains(QChar(0)))continue;
            QFile out(dir+"/"+name);
            if(!out.open(QIODevice::WriteOnly))return fail(QString("Media write failed"));
            extract(out,16*1024*1024);if(!error.isEmpty())return;
        }while(unzGoToNextFile(z)==UNZ_OK);
    }
};
static QString cloze(QString text,int ord,bool reveal){
    QRegExp token("\\{\\{c(\\d+)::([^{}]+)\\}\\}");
    int at=0;
    while((at=token.indexIn(text,at))>=0){
        QStringList parts=token.cap(2).split("::");
        QString replacement=(reveal||token.cap(1).toInt()!=ord+1)?parts.first():"["+parts.value(1,"...")+"]";
        text.replace(at,token.matchedLength(),replacement);at+=replacement.size();
    }
    return text;
}
static QString extractDeck(QString path,QString home,QString &message,QString folder){
    QString dir=home+"/"+folder;
    {
        Package zip(path);if(!zip.error.isEmpty())return zip.error;
        if(zip.has("collection.anki21b"))return QString::fromUtf8("Hãy xuất APKG ở chế độ hỗ trợ Anki cũ.");
        if(!zip.has("collection.anki21")&&!zip.has("collection.anki2"))return QString("Missing collection.anki2");
        QTemporaryFile tmp(home+"/import-XXXXXX");
        if(!tmp.open())return QString("No temporary storage");
        zip.extract(tmp,128*1024*1024);tmp.close();if(!zip.error.isEmpty())return zip.error;
        Db source(tmp.fileName(),true);
        if(!source.error.isEmpty())return source.error;
        Query col(source,"SELECT decks FROM col LIMIT 1");
        if(!col.next())return QString("Missing col");
        QVariantMap decks=json(col.str(0).toUtf8());
        Query cards(source,"SELECT c.did,n.guid,c.ord,n.flds FROM cards c JOIN notes n ON n.id=c.nid");
        Db dest(home+"/study.db");
        if(!dest.error.isEmpty())return dest.error;
        Transaction transaction(dest);
        int count=0,total=0;
        while(cards.next()){
            if(++total>100000)return QString("100000 card limit");
            QString deck=decks.value(cards.str(0)).toMap().value("name").toString();
            if(deck.isEmpty())deck=QFileInfo(path).completeBaseName();
            QStringList fields=cards.str(3).split(QChar(31));
            QString a=fields.value(0),b=fields.value(1);
            int ord=int(cards.num(2));
            if(a.contains(QRegExp("\\{\\{c[0-9]+::"))){
                b=cloze(a,ord,true)+"<br>"+b;a=cloze(a,ord,false);
            }else if(ord==1)qSwap(a,b);
            if(a.trimmed().isEmpty()||b.trimmed().isEmpty()||cards.str(1).isEmpty())continue;
            Query insert(dest,"INSERT OR IGNORE INTO items(deck,front,back,origin,media) VALUES(?,?,?,?,?)");
            insert.arg(1,deck).arg(2,a).arg(3,b).arg(4,cards.str(1)+":"+cards.str(2)).arg(5,folder).next();
            if(!dest.error.isEmpty())return dest.error;
            count+=sqlite3_changes(dest.h);
        }
        if(!source.error.isEmpty())return source.error;
        if(count)zip.media(dir);
        if(!zip.error.isEmpty())return zip.error;
        transaction.commit();
        if(!dest.error.isEmpty())return dest.error;
        message=QString::fromUtf8("Đã thêm %1 thẻ · bỏ qua %2 thẻ trùng hoặc không hỗ trợ.").arg(count).arg(total-count);
        return QString();
    }
}
QString importDeck(QString path,QString home){
    QString message;
    QString folder="media-"+QUuid::createUuid().toString();
    QString error=extractDeck(path,home,message,folder);
    if(error.isEmpty())return message;
    QDir d(home+"/"+folder);
    foreach(QString f,d.entryList(QDir::Files))d.remove(f);
    QDir().rmdir(d.path());
    return QString::fromUtf8("Lỗi nhập thẻ · ")+error;
}
