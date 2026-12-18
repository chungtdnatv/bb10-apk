#pragma once
#include <QtCore>
#include <sqlite3.h>
#include <cmath>

struct Plan {
    int seconds;
    double stability, difficulty;
    Plan(int grade, double s, double d, int elapsed, bool fsrs) {
        static const double initial[]={0.4872,1.4003,3.7145,13.8206};
        const double days=qMax(0,elapsed)/86400.0;
        const double recall=s>0?1.0/(1.0+days/(9*s)):1.0;
        if (!fsrs) {
            difficulty=5;
            stability=grade==1?0.1:qMax(1.0,s)*(grade==2?1.2:grade==3?2.5:3.5);
            if(s==0) stability=grade==4?4:1;
        } else if(s<=0) {
            difficulty=5.1618-exp(1.2298*(grade-1))+1;
            stability=initial[grade-1];
        } else {
            difficulty=.969*(d-.8975*(grade-3))+.031*1.0;
            if(grade==1)
                stability=qMin(s,2.1072*pow(d,-.0793)*(pow(s+1,.3246)-1)*exp(1.587*(1-recall)));
            else
                stability=s*(1+exp(1.6474)*(11-d)*pow(s,-.1367)*(exp(1.0461*(1-recall))-1)
                            *(grade==2?.2272:grade==4?2.8755:1.0));
        }
        difficulty=qBound(1.0,difficulty,10.0);
        stability=qBound(.1,stability,3650.0);
        seconds=grade==1?60:(grade==2 && (s==0||elapsed<86400))?600:
            86400*qBound(1,int(stability+.5),3650);
    }
};

struct Db {
    QString error;
    sqlite3 *h;
    Db(QString path, bool read=false):h(0) {
        if(sqlite3_open_v2(path.toUtf8(),&h,read?SQLITE_OPEN_READONLY:(SQLITE_OPEN_READWRITE|SQLITE_OPEN_CREATE),0)!=SQLITE_OK){
            error="Cannot open SQLite";return;
        }
        sqlite3_busy_timeout(h,1500);
        sqlite3_limit(h,SQLITE_LIMIT_LENGTH,16*1024*1024);
    }
    ~Db(){if(h)sqlite3_close(h);}
    void exec(const char *sql) {
        if(error.isEmpty() && sqlite3_exec(h,sql,0,0,0)!=SQLITE_OK) error=QString::fromUtf8(sqlite3_errmsg(h));
    }
};
struct Query {
    QString &error;
    sqlite3_stmt *s;
    sqlite3 *h;
    Query(Db &db,const char *sql):error(db.error),s(0),h(db.h) {
        if(error.isEmpty() && sqlite3_prepare_v2(h,sql,-1,&s,0)!=SQLITE_OK) error=QString::fromUtf8(sqlite3_errmsg(h));
    }
    ~Query(){sqlite3_finalize(s);}
    Query &arg(int i,QString value){
        if(error.isEmpty() && sqlite3_bind_text(s,i,value.toUtf8(),-1,SQLITE_TRANSIENT)!=SQLITE_OK)error=QString("SQL parameter");
        return *this;
    }
    Query &arg(int i,double value){
        if(error.isEmpty() && sqlite3_bind_double(s,i,value)!=SQLITE_OK)error=QString("SQL number");
        return *this;
    }
    bool next(){
        if(!error.isEmpty()||!s)return false;
        int result=sqlite3_step(s);
        if(result!=SQLITE_ROW&&result!=SQLITE_DONE)error=QString::fromUtf8(sqlite3_errmsg(h));
        return result==SQLITE_ROW;
    }
    QString str(int i){return QString::fromUtf8((const char*)sqlite3_column_text(s,i));}
    double num(int i){if(!s)return 0;return sqlite3_column_double(s,i);}
};
struct Transaction {
    Db &db; bool done;
    Transaction(Db &d):db(d),done(false){db.exec("BEGIN IMMEDIATE");}
    ~Transaction(){if(!done)sqlite3_exec(db.h,"ROLLBACK",0,0,0);}
    void commit(){db.exec("COMMIT"); done=db.error.isEmpty();}
};
QString importDeck(QString path,QString home);
QVariantMap request(QString home,QString action,QVariantMap options);
