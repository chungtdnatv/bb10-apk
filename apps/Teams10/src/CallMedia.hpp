#ifndef TEAMS10_CALLMEDIA_HPP
#define TEAMS10_CALLMEDIA_HPP
#include <QThread>
#include <QAtomicInt>
#include <QVariant>
class CallMedia : public QThread {
    Q_OBJECT
    Q_PROPERTY(bool active READ isRunning NOTIFY stateChanged)
public:
    CallMedia():stopped(1),video(false) {
        connect(this,SIGNAL(finished()),this,SIGNAL(stateChanged()));
        connect(this,SIGNAL(frame(QByteArray)),this,SLOT(display(QByteArray)),Qt::QueuedConnection);
    }
    ~CallMedia() { stop(); wait(); }
    Q_INVOKABLE void begin(const QString &host,const QString &key,const QString &link,bool camera);
    Q_INVOKABLE void stop() { stopped.fetchAndStoreOrdered(1); }
signals:
    void stateChanged();
    void notice(const QString &message);
    void frame(const QByteArray &rgb);
    void picture(const QVariant &image);
private slots:
    void display(const QByteArray &rgb);
private:
    void run();
    QAtomicInt stopped;
    bool video;
    QByteArray address,secret,url;
};
#endif
