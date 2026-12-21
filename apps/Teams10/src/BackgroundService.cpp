// Native JSON only: no QtScript/QML engine is created in the headless process.
#include "BackgroundService.hpp"
#include <bb/data/JsonDataAccess>
#include <QDateTime>
#include <QCryptographicHash>
#include <QSettings>
#include "NativeText.hpp"
#include <QUrl>
#include <QRegExp>
namespace {
const char *CLIENT="1fec8e78-bce4-4aaf-ab1b-5451cc387264";
QByteArray serialize(const QVariant &v){bb::data::JsonDataAccess json;QByteArray out;json.saveToBuffer(v,&out);return out;}
QVariant decode(const QString &v){bb::data::JsonDataAccess json;return json.loadFromBuffer(v);}
QString field(const QVariantMap &v,const char *a,const char *b){return v.value(a,v.value(b)).toString();}
qint64 stamp(QString s){s.replace(QRegExp("(\\.\\d{3})\\d+Z$"),"\\1Z");QDateTime t=QDateTime::fromString(s,Qt::ISODate);return t.isValid()?t.toMSecsSinceEpoch():0;}
QByteArray binding(const QVariantMap &s){
 // In-memory only. A logout, account change or refresh rotation invalidates the grant.
 return QCryptographicHash::hash(serialize(s),QCryptographicHash::Sha1);
}
bool region(const QString &s){return s=="emea"||s=="amer"||s=="apac";}
}
BackgroundService::BackgroundService():m_net(0,true),m_expires(0),m_retryAfter(0),m_stage(0),m_serial(0){
 m_timer.setSingleShot(true);connect(&m_timer,SIGNAL(timeout()),this,SLOT(poll()));
 connect(&m_net,SIGNAL(completed(int,int,const QString&,const QString&,const QVariantMap&)),this,SLOT(completed(int,int,const QString&,const QString&,const QVariantMap&)));
 connect(&m_net,SIGNAL(serviceWake()),this,SLOT(wake()));
 m_timer.start(250);
}
void BackgroundService::wake(){
 if(!m_stage&&QDateTime::currentMSecsSinceEpoch()>=m_retryAfter)m_timer.start(100);
}
void BackgroundService::clearAccess(){
 m_access.clear();m_binding.clear();m_expires=0;
}
void BackgroundService::finish(const QString &status,int delay){
 QSettings s("BB10Toolkit","Teams10");if(status=="poll OK")s.setValue("lastServicePoll",QDateTime::currentDateTime().toString("dd/MM HH:mm:ss"));s.setValue("serviceStatus",status);s.setValue("serviceHeartbeat",QDateTime::currentDateTime().toString(Qt::ISODate));s.sync();
 m_stage=0;m_session.clear();m_net.releaseSession();m_timer.start(delay);
}
void BackgroundService::poll(){
 m_net.reloadSettings();
 QSettings settings("BB10Toolkit","Teams10");
 if(!m_net.backgroundEnabled()){finish("disabled",60000);return;}
 QString raw=m_net.loadSession();m_session=decode(raw).toMap();
 // Keep only an in-memory snapshot while Microsoft requests are running. Holding
 // the file lease here made the UI wait forever at "Đang khôi phục phiên" after
 // the app was reopened while the headless service was polling.
 m_net.releaseSession();
 if(m_session.value("busy").toBool()){clearAccess();finish("UI owns session",2500);return;}
 if(m_binding!=binding(m_session)||QDateTime::currentMSecsSinceEpoch()>=m_expires)clearAccess();
 if(m_session.value("clientId").toString()!=CLIENT||m_session.value("refresh").toString().isEmpty()){finish("no saved session",15000);return;}
 m_region=m_session.value("region","emea").toString();if(!region(m_region))m_region="emea";
 QString tenant=m_session.value("tenant").toString();
 if(!QRegExp("[A-Za-z0-9][A-Za-z0-9.-]{0,252}").exactMatch(tenant)||tenant=="common"||tenant=="consumers"){finish("invalid session",300000);return;}
 if(m_access.isEmpty())refresh();else fetchChats();
}
void BackgroundService::fetchChats(){
 // No session writes while waiting for Teams. Let the UI acquire its lease immediately.
 m_net.releaseSession();
 if(region(m_session.value("region").toString())){
  m_stage=4;send("GET","https://teams.microsoft.com/api/csa/"+m_region+"/api/v2/teams/users/me");
 }else discover();
}
void BackgroundService::send(const QString &method,const QString &url,const QByteArray &body){
 QVariantMap headers;headers["Accept"]="application/json";
 if(m_stage==1)headers["Content-Type"]="application/x-www-form-urlencoded";
 else headers["Authorization"]="Bearer "+m_access;
 m_net.request(++m_serial,method,url,QString::fromUtf8(body),headers);
}
void BackgroundService::refresh(){
 m_stage=1;QByteArray body="client_id="+QByteArray(CLIENT)+"&grant_type=refresh_token&refresh_token="+QUrl::toPercentEncoding(m_session.value("refresh").toString())+"&scope="+QUrl::toPercentEncoding("https://chatsvcagg.teams.microsoft.com/.default openid profile offline_access");
 send("POST","https://login.microsoftonline.com/"+m_session.value("tenant").toString()+"/oauth2/v2.0/token",body);
}
void BackgroundService::discover(){m_stage=2;send("GET","https://teams.microsoft.com/api/csa/api/v2/teams/users/me");}
void BackgroundService::completed(int id,int status,const QString &body,const QString &,const QVariantMap &headers){
 if(id!=m_serial||!m_stage)return;
 QVariantMap data=decode(body).toMap();
 if(status==429){int seconds=headers.value("retry-after","60").toInt();int delay=qBound(60,seconds,3600)*1000;m_retryAfter=QDateTime::currentMSecsSinceEpoch()+delay;finish("throttled",delay);return;}
 if(m_stage==1){
  if(status!=200||data.value("access_token").toString().isEmpty()){
   if(status==400&&data.value("error").toString()=="invalid_grant")m_net.clearSession();
   bool blocked=status==400||status==401||status==403;
   finish(blocked?"sign in again":"network retry",blocked?300000:30000);return;
  }
  m_access=data.value("access_token").toString();
  if(!data.value("refresh_token").toString().isEmpty()){
   m_session["refresh"]=data.value("refresh_token");if(!m_net.saveSession(QString::fromUtf8(serialize(m_session)))){clearAccess();finish("session save failed",300000);return;}
  }
  m_binding=binding(m_session);
  m_expires=QDateTime::currentMSecsSinceEpoch()+1000LL*qBound(0,data.value("expires_in",300).toInt()-90,3600);
  fetchChats();return;
 }
 if(status==401){clearAccess();finish("renew grant",5000);return;}
 if(m_stage==4&&((status>=300&&status<400)||status==404)){discover();return;}
 if(status>=300&&status<400&&m_stage==2){
  QString location=headers.value("location").toString();QRegExp match("^(https://teams\\.microsoft\\.com)?/api/csa/(emea|amer|apac)/api/v2/teams/users/me(\\?[^# ]*)?$");
  if(!match.exactMatch(location)){finish("unsupported region",300000);return;}
  m_region=match.cap(2);m_stage=3;send("GET","https://teams.microsoft.com/api/csa/"+m_region+"/api/v2/teams/users/me");return;
 }
 if(status!=200||data.value("chats").type()!=QVariant::List){finish(status==401||status==403?"access denied":"network retry",60000);return;}
 // Never post a late result for a different or signed-out account.
 QVariantMap current=decode(m_net.loadSession()).toMap();
 if(binding(current)!=m_binding){clearAccess();finish("session changed",2500);return;}
 process(data);
 if(m_session.value("region").toString()!=m_region){
  m_session["region"]=m_region;
  if(m_net.saveSession(QString::fromUtf8(serialize(m_session))))m_binding=binding(m_session);
 }
 finish("poll OK");
}
void BackgroundService::process(const QVariantMap &data){
 QVariantMap profile=m_session.value("profile").toMap();QString oid=profile.value("id").toString(),tenant=profile.value("tenantId",m_session.value("tenant")).toString();
 if(oid.isEmpty())return;
 QString account=QString("native2|")+CLIENT+"|"+tenant+"|"+oid;
 QVariantList cached=decode(m_net.loadCache(account,"chats")).toList();QMap<QString,QString> names;QMap<QString,QStringList> faces;QMap<QString,QString> portraits;
 foreach(QVariant c,cached){
  QVariantMap row=c.toMap();
  QString id=row.value("id").toString();
  faces[id]=row.value("faces").toStringList();
  // Photos can finish after the conversation list was persisted.
  foreach(const QString &peer,row.value("faceIds").toStringList()){
   QString image=m_net.loadCache(account,"portrait:"+peer.toLower());
   if(!image.isEmpty()&&!faces[id].contains(image))faces[id].append(image);
  }
  names[id]=row.value("title").toString();
  if(row.value("type").toString()=="oneOnOne"&&!faces[id].isEmpty())
   portraits[row.value("person").toString().toLower()]=faces[id].first();
 }
 qint64 baseline=m_net.loadCache(account,"feedThrough").toLongLong(),through=baseline;
 foreach(QVariant raw,data.value("chats").toList()){
  QVariantMap c=raw.toMap(),last=c.value("lastMessage").toMap();QString id=c.value("id").toString();
  if(c.value("isConversationDeleted").toBool()||(!id.startsWith("19:")&&!id.startsWith("8:")&&id!="48:notes"))continue;
  QString title=names.value(id,c.value("title").toString());if(title.isEmpty())title=field(last,"imDisplayName","imdisplayname");if(title.isEmpty())title="Teams chat";
  QByteArray html=last.value("content").toString().toUtf8();std::string content(html.constData(),html.size());std::string text=field(last,"messagetype","messageType")=="Text"?NativeText::decode(content):NativeText::plain(content);QString preview=QString::fromUtf8(text.data(),text.size());
  QString time=field(last,"composetime","composeTime");if(time.isEmpty())time=field(last,"originalarrivaltime","originalArrivalTime");
  QVariantMap summary;summary["baseline"]=baseline;summary["id"]=id;summary["title"]=title;summary["preview"]=preview;summary["timestamp"]=stamp(time);summary["stamp"]=last.value("id",time);summary["own"]=c.value("isLastMessageFromMe").toBool()||last.value("from").toString().toLower().contains("8:orgid:"+oid.toLower());
  QStringList icons=faces.value(id);
  QString sender=QUrl::fromPercentEncoding(last.value("from").toString().section('/',-1).toUtf8()).toLower();
  QString photo=portraits.value(sender);
  if(photo.isEmpty()&&!sender.isEmpty())photo=m_net.loadCache(account,"portrait:"+sender);
  if(!photo.isEmpty()){icons.removeAll(photo);icons.prepend(photo);}
  summary["faces"]=icons;summary["group"]=!c.value("isOneOnOne").toBool();
  through=qMax(through,summary.value("timestamp").toLongLong());
  m_net.observeChat(account,summary,false);
 }
 if(through>baseline)m_net.saveCache(account,"feedThrough",QString::number(through));
}
