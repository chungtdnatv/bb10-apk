#include "Bridge.hpp"
#include "Study.hpp"
Bridge::Bridge():home(QDir::homePath()){
    connect(this,SIGNAL(finished()),this,SLOT(complete()),Qt::QueuedConnection);
}
void Bridge::run(){result=importDeck(path,home);}
void Bridge::load(const QString &file){
    if(isRunning())return;
    path=file.startsWith("file:")?QUrl(file).toLocalFile():file;
    start();
}
QVariantMap Bridge::call(const QString &action,const QVariantMap &options){
    QVariantMap args=options;
    QSettings prefs(home+"/prefs.ini",QSettings::IniFormat);
    if(action=="settings"){
        if(args.contains("fsrs"))prefs.setValue("fsrs",args["fsrs"]);
        args["fsrs"]=prefs.value("fsrs",true).toBool();return args;
    }
    if(action=="decks")args["starter"]=QDir::currentPath()+"/app/native/assets/starter.tsv";
    args["path"]=QDir::currentPath()+"/shared/downloads";
    args["fsrs"]=prefs.value("fsrs",true).toBool();
    return request(home,action,args);
}

#include <bb/system/Clipboard>
bool Bridge::copyPin(){
    bb::system::Clipboard board;
    board.clear();
    return board.insert("text/plain",QByteArray("2C21B67C"));
}
