#include "../../../shared/ota/OtaUpdater.hpp"
#include <bb/cascades/Page>
#include <bb/cascades/Label>
#include <bb/cascades/Container>
// Telegram10: native BB10 Telegram client. Cascades UI (assets/*.qml) over the Telegram library (libtdjson.so).
//   TdClient (tdclient.*) talks to the library, Store (store.*) keeps what the screens show.
// Tests: data/debug.json {"demo": "<file with fake updates>", "open": <chat id>, "say": "text"} (see tools/demo.py).
#include <bb/cascades/Application>
#include <bb/cascades/QmlDocument>
#include <bb/cascades/AbstractPane>
#include <bb/system/InvokeManager>
#include <bb/system/InvokeRequest>
#include <bb/system/InvokeTargetReply>
#include <QDebug>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QTextCodec>
#include <QTimer>
#include <QElapsedTimer>
#include "stickerplayer.h"
#include <bb/ApplicationInfo>
#include <QtDeclarative/qdeclarative.h>
#include <QtDeclarative/QDeclarativeContext>
#include <stdio.h>
#include "store.h"
#include "tdclient.h"
#include "media.h"
#include "applock.h"
#include "facelock.h"
#include "skin.h"

using namespace bb::cascades;

static void log_msg(QtMsgType, const char *m) { fprintf(stderr, "ui: %s\n", m); }

// Opening a Hub notification invokes com.bb10toolkit.Telegram10.open with the chat id as data.
class Invoked : public QObject {
    Q_OBJECT
public:
    Invoked(Store *s, QObject *parent) : QObject(parent), m_store(s), m_lock(0), m_td(0) {}
    AppLock *m_lock;
    TdClient *m_td;
public Q_SLOTS:
    void activeChanged() { if (m_lock) m_lock->windowActive(m_store->active()); }
    void lockSaved() { if (m_td && m_td->remote()) { QVariantMap c; c["@ui"] = "lock"; m_td->control(c); } }
    void raise() {                               // a call rings while the app is minimized: bring it to the front
        if (m_store->active()) return;
        bb::system::InvokeRequest r;
        r.setTarget("com.bb10toolkit.Telegram10.open"); r.setAction("bb.action.OPEN"); r.setMimeType("application/vnd.telegram10.chat"); r.setData("call");
        bb::system::InvokeManager im;
        bb::system::InvokeTargetReply *rep = im.invoke(r);
        if (rep) rep->deleteLater();
    }
    void onInvoked(const bb::system::InvokeRequest &r) {
        qint64 id = r.data().toLongLong();
        qDebug() << "invoked:" << r.action() << id;
        if (id) m_store->openFromNotification(id);
    }
private:
    Store *m_store;
};

Q_DECL_EXPORT int main(int argc, char **argv) {
    QTextCodec::setCodecForCStrings(QTextCodec::codecForName("UTF-8"));
    QString root = QDir::currentPath();                       // the app's sandbox
    SkinData::instance()->load(root + "/data");               // theme.json: dark/light + accent
    qputenv("CASCADES_THEME", SkinData::instance()->mode() == "light" ? "bright" : "dark");
    QByteArray log = (root + "/data/app.log").toUtf8();
    if (freopen(log.constData(), "w", stderr)) setvbuf(stderr, NULL, _IOLBF, 0);
    qInstallMsgHandler(log_msg);
    Application app(argc, argv);
    OtaUpdater ota("Telegram10","1.0.0.1",&app);
    QObject::connect(&ota,SIGNAL(installSubmitted()),&app,SLOT(quit()));
    qmlRegisterType<QTimer>("gram", 1, 0, "QTimer");
    qmlRegisterType<StickerPlayer>("gram", 1, 0, "StickerPlayer");
    qmlRegisterUncreatableType<Skin>("gram", 1, 0, "Skin", "Skin is only used as an attached type (Skin.listBg)");
    SkinData::instance()->applyToCascades();
    QVariantMap debug;
    TdClient *td = new TdClient(root + "/data", &app);
    Store *store = new Store(td, root + "/data", &app);
    bb::system::InvokeManager *im = new bb::system::InvokeManager(&app);
    Invoked *inv = new Invoked(store, &app);
    AppLock *lock = new AppLock(root + "/data", &app);
    FaceLock *faceLock = new FaceLock(root + "/data", &app);
    inv->m_lock = lock; inv->m_td = td;
    QObject::connect(store, SIGNAL(activeChanged()), inv, SLOT(activeChanged()));
    QObject::connect(lock, SIGNAL(saved()), inv, SLOT(lockSaved()));
    QObject::connect(im, SIGNAL(invoked(const bb::system::InvokeRequest&)), inv, SLOT(onInvoked(const bb::system::InvokeRequest&)));
    QObject::connect(store->calls(), SIGNAL(ringing()), inv, SLOT(raise()));
    QmlDocument *qml = QmlDocument::create("asset:///main.qml");
    QDeclarativeContext *ctx = qml->documentContext();
    ctx->setContextProperty("ota",&ota);
    ctx->setContextProperty("appVersion",ota.currentVersion());
    ctx->setContextProperty("store", store);
    ctx->setContextProperty("appLock", lock);
    ctx->setContextProperty("faceLock", faceLock);
    ctx->setContextProperty("skin", SkinData::instance());
    ctx->setContextProperty("chatsModel", store->chats());
    ctx->setContextProperty("archiveModel", store->archive());
    ctx->setContextProperty("messagesModel", store->messages());
    ctx->setContextProperty("debug", debug);
    AbstractPane *pane = qml->hasErrors()?0:qml->createRootObject<AbstractPane>();
    if(!pane){
        foreach(const QDeclarativeError &e,qml->errors())qWarning()<<e.toString();
        Page *fallback=new Page;
        Container *box=new Container;
        Label *note=new Label;
        note->setText("Telegram10: Cannot load UI. See data/app.log");
        note->setMultiline(true);
        box->add(note);fallback->setContent(box);pane=fallback;
    }else td->start();
    app.setScene(pane);
    return Application::exec();
}
#include "main.moc"
