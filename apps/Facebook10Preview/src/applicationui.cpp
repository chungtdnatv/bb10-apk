#include "applicationui.hpp"
#include <bb/cascades/Application>
#include <bb/cascades/Page>
#include <bb/cascades/QmlDocument>
#include <bb/system/InvokeRequest>
#include <bb/system/InvokeTargetReply>
#include <QUrl>

using namespace bb::cascades;
using namespace bb::system;


void ApplicationUI::openFacebook() {
    InvokeRequest req;
    req.setAction("bb.action.OPEN");
    req.setTarget("sys.browser");
    req.setUri(QUrl("https://www.facebook.com/"));
    InvokeTargetReply *reply = manager.invoke(req);
    if (!reply) {
        emit browserFailed();
        return;
    }
    connect(reply, SIGNAL(finished()), this, SLOT(finished()));
}

void ApplicationUI::finished() {
    InvokeTargetReply *reply = qobject_cast<InvokeTargetReply *>(sender());
    if (!reply) return;
    if (reply->error() != InvokeReplyError::None) emit browserFailed();
    reply->deleteLater();
}
