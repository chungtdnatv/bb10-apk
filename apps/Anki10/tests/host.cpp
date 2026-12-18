#include "Study.hpp"
#include <cassert>
#include <cstdio>

int main(int argc,char **argv){
    assert(argc==2);
    QString home=QString::fromLocal8Bit(argv[1]);
    QVariantMap args;
    assert(request(home,"decks",args)["rows"].toList().isEmpty());
    assert(request(home,"save",args).contains("error"));
    args["deck"]="Test";args["front"]="<b>Hello</b>";args["back"]="Xin chao";
    assert(!request(home,"save",args).contains("error"));
    QVariantMap card=request(home,"next",args);
    assert(card["front"]=="Hello");
    assert(card["frontHtml"]=="<html><b>Hello</b></html>");
    args["id"]=card["id"];args["grade"]=3;
    assert(!request(home,"rate",args).contains("error"));
    assert(request(home,"rate",args).contains("error"));
    assert(!request(home,"next",args).contains("id"));
    assert(request(home,"decks",args)["today"].toInt()==1);
    assert(request(home,"stats",args)["rows"].toList().size()==1);
    assert(request(home,"undo",args)["id"]==card["id"]);
    assert(request(home,"next",args)["id"]==card["id"]);
    args["back"]="Edited";
    assert(!request(home,"save",args).contains("error"));
    args["term"]="Edited";
    assert(request(home,"search",args)["rows"].toList().size()==1);
    args["path"]=home;
    assert(QFileInfo(home+"/"+request(home,"backup",args)["file"].toString()).isFile());
    for(int i=0;i<2;i++){
        QString result=importDeck(home+"/study.apkg",home);
        qDebug()<<result;
        assert(!result.startsWith(QString::fromUtf8("Lỗi")));
    }
    assert(!QFile::exists(home+"/escaped.mp3"));
    assert(importDeck(home+"/bad.apkg",home).startsWith(QString::fromUtf8("Lỗi")));
    assert(importDeck(home+"/new.apkg",home).startsWith(QString::fromUtf8("Lỗi")));
    args["deck"]="Imported";
    card=request(home,"next",args);
    assert(card["front"]=="[city]" && card["back"].toString().contains("Paris"));
    assert(card["frontImage"].toString().startsWith("file:"));
    assert(card["backAudio"].toString().startsWith("file:"));
    args["term"]="";
    assert(request(home,"search",args)["rows"].toList().size()==2);
    assert(Plan(1,0,0,0,true).seconds==60);
    assert(Plan(2,0,0,0,true).seconds==600);
    assert(Plan(3,0,0,0,true).seconds==345600);
    assert(Plan(4,0,0,0,true).seconds==1209600);
    assert(Plan(3,0,0,0,false).seconds==86400);
    assert(Plan(4,10,5,864000,true).seconds>Plan(3,10,5,864000,true).seconds);
    // Upgrade an existing user collection without losing a personal edit or grade.
    args["id"]=1;args["grade"]=3;
    assert(!request(home,"rate",args).contains("error"));
    args["starter"]=home+"/partial.tsv";
    QFile broken(args["starter"].toString());assert(broken.open(QIODevice::WriteOnly));
    broken.write("partial\tbad\tfront\tback\n");broken.close();
    assert(request(home,"decks",args).contains("warning"));
    args["starter"]="assets/starter.tsv";
    for(int n=0;n<2;n++){
        QVariantMap result=request(home,"decks",args);
        assert(!result.contains("warning") && result["today"].toInt()==1);
        assert(result["rows"].toList().size()==18);
        int total=0;
        foreach(QVariant row,result["rows"].toList())total+=row.toMap()["total"].toInt();
        assert(total==670);
        assert(request(home,"get",args)["back"]=="Edited");
    }
    args["deck"]="Test";
    QVariantList practice=request(home,"practice",args)["rows"].toList();
    assert(practice.size()==1 && practice.first().toMap()["b"]=="Edited");
    args["deck"]=QString::fromUtf8("Nhật · Hiragana cơ bản");
    practice=request(home,"practice",args)["rows"].toList();
    assert(practice.size()==40 && practice.first().toMap()["b"].toString().contains("\n"));
    assert(request(home,"decks",args)["today"].toInt()==1);
    puts("PASS bundled decks, rollback, restart and personal progress");
    puts("PASS SQLite, import, media, ratings, edit, undo, backup, stats");
}
