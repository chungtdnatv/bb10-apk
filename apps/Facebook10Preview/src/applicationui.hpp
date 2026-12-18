#pragma once
#include <QObject>
#include <bb/system/InvokeManager>

class ApplicationUI : public QObject {
    Q_OBJECT
public:
    Q_INVOKABLE void openFacebook();
signals:
    void browserFailed();
private slots:
    void finished();
private:
    bb::system::InvokeManager manager;
};
