#ifndef TEAMS10_HUB_HPP
#define TEAMS10_HUB_HPP
#include <QString>
#include <QStringList>
class TeamsHub {
 QString m_assets;
 void *m_handle;bool m_attempted;
public:
 TeamsHub();~TeamsHub();bool init();
 bool post(const QString &id,const QString &title,const QString &preview,qint64 time,bool unread,const QStringList &faces=QStringList(),bool group=false,bool iconOnly=false);
 bool markRead(const QString &id,qint64 through);
 void clear();
};
#endif
