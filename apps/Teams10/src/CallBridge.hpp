#ifndef TEAMS10_CALLBRIDGE_HPP
#define TEAMS10_CALLBRIDGE_HPP
#include <QObject>
#include <QVariant>

class CallBridge : public QObject {
    Q_OBJECT
public:
    Q_INVOKABLE QVariant qr(const QString &link) const;
    Q_INVOKABLE bool copyLink(const QString &link) const;
};
#endif
