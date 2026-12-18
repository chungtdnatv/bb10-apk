#include "applicationui.hpp"
#include <bb/cascades/Application>
#include <bb/cascades/Page>
#include <bb/cascades/QmlDocument>
#include <bb/system/InvokeRequest>
#include <bb/system/InvokeTargetReply>
#include <QUrl>
#include <QtNetwork/QNetworkRequest>
#include <QRegExp>

using namespace bb::cascades;
using namespace bb::system;

ApplicationUI::ApplicationUI() : m_pairingBusy(false) {}

void ApplicationUI::startPairing(const QString &relay) {
    QUrl base(relay.trimmed());
    if (relay.contains("REPLACE_WITH_YOUR_VERCEL_DOMAIN") || base.scheme() != "https" || base.host().isEmpty()) {
        m_pairingStatus = QString::fromUtf8("Chưa cấu hình relay Vercel. Hãy triển khai services/facebook10-pairing rồi thay pairingRelay bằng miền HTTPS của bạn.");
        emit pairingChanged(); return;
    }
    m_relay = base.toString(QUrl::StripTrailingSlash);
    m_pairingBusy = true; m_pairingStatus = QString::fromUtf8("Đang tạo mã ghép nối…"); emit pairingChanged();
    QNetworkRequest req(QUrl(m_relay + "/api/pair/start"));
    req.setHeader(QNetworkRequest::ContentTypeHeader, "application/json");
    QNetworkReply *reply = network.post(req, QByteArray("{}"));
    connect(reply, SIGNAL(finished()), this, SLOT(pairStartFinished()));
}

void ApplicationUI::pollPairing() {
    if (m_relay.isEmpty() || m_pairingCode.isEmpty() || m_pairingBusy) return;
    m_pairingBusy = true; emit pairingChanged();
    QNetworkRequest req(QUrl(m_relay + "/api/pair/status?code=" + QUrl::toPercentEncoding(m_pairingCode)));
    QNetworkReply *reply = network.get(req);
    connect(reply, SIGNAL(finished()), this, SLOT(pairStatusFinished()));
}

void ApplicationUI::pairStartFinished() { handlePairReply(qobject_cast<QNetworkReply *>(sender()), true); }
void ApplicationUI::pairStatusFinished() { handlePairReply(qobject_cast<QNetworkReply *>(sender()), false); }

void ApplicationUI::handlePairReply(QNetworkReply *reply, bool start) {
    QByteArray body = reply->readAll(); const int status = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
    reply->deleteLater(); m_pairingBusy = false;
    if (status != 200 || body.isEmpty()) { m_pairingStatus = status == 0 ? QString::fromUtf8("Không kết nối được relay. Kiểm tra Internet và miền Vercel.") : QString::fromUtf8("Relay trả về phản hồi không hợp lệ."); emit pairingChanged(); return; }
    QRegExp codeRx("\\\"code\\\"\\s*:\\s*\\\"([^\\\"]+)");
    QRegExp urlRx("\\\"pairUrl\\\"\\s*:\\s*\\\"([^\\\"]+)");
    QRegExp pairedRx("\\\"paired\\\"\\s*:\\s*true");
    if (start) {
        if (codeRx.indexIn(QString::fromUtf8(body)) < 0 || urlRx.indexIn(QString::fromUtf8(body)) < 0) { m_pairingStatus = QString::fromUtf8("Relay thiếu dữ liệu ghép nối."); emit pairingChanged(); return; }
        m_pairingCode = codeRx.cap(1); m_pairingUrl = urlRx.cap(1);
        m_pairingStatus = QString::fromUtf8("Mở liên kết trên điện thoại và xác nhận ghép nối.");
    } else if (pairedRx.indexIn(QString::fromUtf8(body)) >= 0) {
        m_pairingStatus = QString::fromUtf8("Đã xác nhận trên điện thoại. Chưa nhận cookie hoặc mật khẩu.");
    } else m_pairingStatus = QString::fromUtf8("Đang chờ điện thoại xác nhận…");
    emit pairingChanged();
}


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
