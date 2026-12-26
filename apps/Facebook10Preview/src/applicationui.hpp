#pragma once
#include <QObject>
#include <bb/system/InvokeManager>
#include <QtNetwork/QNetworkAccessManager>
#include <QtNetwork/QNetworkReply>

class ApplicationUI : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString pairingUrl READ pairingUrl NOTIFY pairingChanged)
    Q_PROPERTY(QString pairingCode READ pairingCode NOTIFY pairingChanged)
    Q_PROPERTY(QString pairingStatus READ pairingStatus NOTIFY pairingChanged)
    Q_PROPERTY(bool pairingBusy READ pairingBusy NOTIFY pairingChanged)
public:
    ApplicationUI();
    Q_INVOKABLE void openFacebook();
    Q_INVOKABLE void startPairing(const QString &relay);
    Q_INVOKABLE void pollPairing();
    QString pairingUrl() const { return m_pairingUrl; }
    QString pairingCode() const { return m_pairingCode; }
    QString pairingStatus() const { return m_pairingStatus; }
    bool pairingBusy() const { return m_pairingBusy; }
signals:
    void browserFailed();
    void pairingChanged();
private slots:
    void finished();
private:
    bb::system::InvokeManager manager;
    QNetworkAccessManager network;
    QString m_relay, m_pairingUrl, m_pairingCode, m_pairingStatus;
    bool m_pairingBusy;
    void handlePairReply(QNetworkReply *reply, bool start);
private slots:
    void pairStartFinished();
    void pairStatusFinished();
};
