#pragma once
#include <QThread>
#include <QVariantMap>
#include <QSettings>

class Bridge:public QThread {
    Q_OBJECT
    QString home,path,result;
public:
    Bridge();
    ~Bridge(){wait();}
    Q_INVOKABLE bool copyPin();
    Q_INVOKABLE QVariantMap call(const QString &action,const QVariantMap &options);
    Q_INVOKABLE void load(const QString &file);
    void run();
private slots:
    void complete(){emit imported(result);}
signals:
    void imported(const QString &message);
};
