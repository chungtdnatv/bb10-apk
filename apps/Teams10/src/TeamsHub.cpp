#include "TeamsHub.hpp"
#include "NotificationCursor.hpp"
#include <QSettings>
#include <bb/pim/unified/unified_data_source.h>
#include <bb/platform/Notification>
#include <bb/system/InvokeRequest>
#include <QDir>
#include <QDateTime>
#include <QUrl>
#include <QtGui/QImage>
#include <QFile>
#include <QFileInfo>
#include <QCryptographicHash>
#include <QTemporaryFile>
#include <QVariant>
#include <cstdio>

static QString publicAssets(){return QDir::currentPath()+"/app/public/res_hub";}
static QString hubDirectory(){return QDir::currentPath()+"/shared/misc/.Teams10Hub";}
static QString prepareAssets(){
 const QString dir=hubDirectory();
 if(!QDir().mkpath(dir)||QFileInfo(dir).isSymLink())return publicAssets();
 const QString fallback=dir+"/ic_hub.png";
 if(!QFile::exists(fallback)&&!QFile::copy(publicAssets()+"/ic_hub.png",fallback))return publicAssets();
 // Hub runs outside the app sandbox. Resolve the shared/ symlink for its process.
 const QString absolute=QDir(dir).canonicalPath();
 return absolute.isEmpty()?publicAssets():absolute;
}

// UDS resolves basenames only. Export small thumbnails, never the original files.
static QString hubIcon(const QString &dir,const QString &id,const QStringList &urls,bool group){
 if(dir==publicAssets())return group?"group.png":"person.png";
 if(dir.isEmpty()||dir!=QDir(hubDirectory()).canonicalPath()||QFileInfo(hubDirectory()).isSymLink())return "ic_hub.png";
 QList<QImage> faces;
 const QString cache=QDir(QDir::homePath()+"/avatars").canonicalPath();
 foreach(const QString &url,urls){
  QFileInfo file(QUrl(url).toLocalFile());
  if(cache.isEmpty()||file.isSymLink()||file.canonicalPath()!=cache||file.suffix()!="png")continue;
  QImage face(file.absoluteFilePath());
  if(!face.isNull())faces.append(face);
  if(faces.size()==4||(!group&&!faces.isEmpty()))break;
 }
 QByteArray digest=QCryptographicHash::hash(id.toUtf8(),QCryptographicHash::Sha1);
 QImage icon(81,81,QImage::Format_ARGB32);
 icon.fill(0);
 for(int y=0;y<81;y++)for(int x=0;x<81;x++){
  if((x-40)*(x-40)+(y-40)*(y-40)>1600)continue;
  QRgb color=qRgb(65+((unsigned char)digest[0]%75),70+((unsigned char)digest[1]%65),155);
  if(!faces.isEmpty()){
   int cell=faces.size()>1?41:81;
   const QImage &face=faces.at(((y/cell)*2+x/cell)%faces.size());
   QRgb pixel=face.pixel(x%cell*face.width()/cell,y%cell*face.height()/cell);
   if(qAlpha(pixel)>100)color=pixel;
  }else{
   int dx=group?qAbs(x-40)-12:x-40;
   if(dx*dx+(y-30)*(y-30)<100 || (y>43&&dx*dx+(y-60)*(y-60)<260))color=qRgb(255,255,255);
  }
  icon.setPixel(x,y,color);
 }
 // UDS caches thumbnails by basename. Change it when the actual pixels change.
 QByteArray pixels=QByteArray::fromRawData(reinterpret_cast<const char*>(icon.constBits()),icon.byteCount());
 QString prefix="t10-"+QString::fromLatin1(digest.toHex())+"-";
 QString name=prefix+QString::fromLatin1(QCryptographicHash::hash(pixels,QCryptographicHash::Sha1).toHex().left(16))+".png";
 QTemporaryFile tmp(dir+"/tmp-XXXXXX");
 if(!tmp.open()||!icon.save(&tmp,"PNG")||!tmp.flush())return "ic_hub.png";
 tmp.setPermissions(QFile::ReadOwner|QFile::WriteOwner|QFile::ReadGroup|QFile::ReadOther);
 tmp.close();
 if(::rename(tmp.fileName().toUtf8().constData(),(dir+"/"+name).toUtf8().constData()))return "ic_hub.png";
 tmp.setAutoRemove(false);
 QDir folder(dir);
 foreach(QString old,folder.entryList(QStringList()<<(prefix+"*.png"),QDir::Files|QDir::NoSymLinks))
  if(old!=name)folder.remove(old);
 return name;
}
static const long long ACCOUNT=741010005LL;
static const char *MIME="application/vnd.teams10.chat";
static const char *TARGET="com.bb10toolkit.Teams10.open";
TeamsHub::TeamsHub():m_handle(0),m_attempted(false){}
TeamsHub::~TeamsHub(){if(m_handle){uds_context_t h=m_handle;uds_close(&h);}}
bool TeamsHub::init(){
 if(m_handle)return true;if(m_attempted)return false;m_attempted=true;
 uds_context_t h=0;if(uds_init(&h,false)!=UDS_SUCCESS||!h)return false;
 m_assets=prepareAssets();
 if(uds_register_client(h,"com.bb10toolkit.Teams10.hub","",m_assets.toUtf8().constData())!=UDS_SUCCESS){
  m_assets=publicAssets();
  if(uds_register_client(h,"com.bb10toolkit.Teams10.hub","",m_assets.toUtf8().constData())!=UDS_SUCCESS){uds_close(&h);return false;}
 }
 uds_account_data_t *a=uds_account_data_create();uds_account_data_set_id(a,ACCOUNT);
 uds_account_data_set_name(a,"Teams10");uds_account_data_set_description(a,"Teams10 messages");
 uds_account_data_set_icon(a,"ic_hub.png");uds_account_data_set_target_name(a,TARGET);uds_account_data_set_type(a,UDS_ACCOUNT_TYPE_IM);uds_account_data_set_supports_compose(a,false);
 int rc=uds_account_updated(h,a);if(rc!=UDS_SUCCESS)rc=uds_account_added(h,a);uds_account_data_destroy(a);
 if(rc!=UDS_SUCCESS){uds_close(&h);return false;}m_handle=h;
 uds_category_data_t *c=uds_category_data_create();uds_category_data_set_id(c,1);uds_category_data_set_account_id(c,ACCOUNT);uds_category_data_set_name(c,"Teams10");uds_category_added(h,c);uds_category_data_destroy(c);
 uds_item_action_data_t *action=uds_item_action_data_create();uds_item_action_data_set_action(action,"bb.action.OPEN");uds_item_action_data_set_target(action,TARGET);uds_item_action_data_set_type(action,"application");uds_item_action_data_set_title(action,"Open Teams10");uds_item_action_data_set_mime_type(action,MIME);uds_item_action_data_set_placement(action,UDS_PLACEMENT_DEFAULT);uds_item_action_data_set_context_mask(action,3);uds_register_item_context_action(h,ACCOUNT,action);uds_item_action_data_destroy(action);
 return true;
}
bool TeamsHub::post(const QString &id,const QString &title,const QString &preview,qint64 time,bool unread,const QStringList &faces,bool group,bool iconOnly){
 QSettings state("BB10Toolkit","Teams10");state.sync();state.beginGroup("hubItems");state.beginGroup(id);
 if(state.value("timestamp",0).toLongLong()>time)return false;
 if(iconOnly && (state.value("timestamp",0).toLongLong()!=time || !state.value("unread",false).toBool() || faces.isEmpty() || !init()))return false;
 state.setValue("unread",unread);
 state.setValue("title",title);state.setValue("preview",preview);state.setValue("timestamp",time);state.sync();
 QString notificationKey=state.value("notificationKey").toString();
 if(!unread&&!notificationKey.isEmpty())bb::platform::Notification::deleteFromInbox(notificationKey);
 bool registered=init();
 if(m_assets.isEmpty())m_assets=prepareAssets();
 QString nameOnDisk=unread?hubIcon(m_assets,id,faces,group):state.value("icon","ic_hub.png").toString();
 if(!QFile::exists(m_assets+"/"+nameOnDisk))nameOnDisk="ic_hub.png";
 state.setValue("icon",nameOnDisk);
 QByteArray iconName=nameOnDisk.toUtf8();
 if(!registered) {
  if(!unread)return true;
  // Fallback produces one standard Hub notification, never alongside a UDS row.
  if(!notificationKey.isEmpty())bb::platform::Notification::deleteFromInbox(notificationKey);
  bb::platform::Notification n;state.setValue("notificationKey",n.key());state.sync();n.setIconUrl(QUrl::fromLocalFile(QFileInfo(m_assets+"/"+nameOnDisk).canonicalFilePath()));n.setTitle(title);n.setBody(preview);n.setTimestamp(time);
  bb::system::InvokeRequest req;req.setTarget(TARGET);req.setAction("bb.action.OPEN");req.setMimeType(MIME);req.setData(id.toUtf8());n.setInvokeRequest(req);n.notify();return false;
 }
 uds_inbox_item_data_t *item=uds_inbox_item_data_create();
 QByteArray source=id.toUtf8(),name=title.toUtf8(),body=preview.toUtf8();
 uds_inbox_item_data_set_account_id(item,ACCOUNT);uds_inbox_item_data_set_source_id(item,source.data());
 uds_inbox_item_data_set_name(item,name.constData());uds_inbox_item_data_set_description(item,body.constData());uds_inbox_item_data_set_icon(item,iconName.constData());uds_inbox_item_data_set_mime_type(item,MIME);uds_inbox_item_data_set_category_id(item,1);uds_inbox_item_data_set_timestamp(item,time);uds_inbox_item_data_set_unread_count(item,unread?1:0);uds_inbox_item_data_set_total_count(item,1);uds_inbox_item_data_set_context_state(item,unread?2:1);uds_inbox_item_data_set_notification_state(item,unread&&!iconOnly);
 int rc=uds_item_updated(m_handle,item);if(rc!=UDS_SUCCESS&&unread&&!iconOnly)rc=uds_item_added(m_handle,item);uds_inbox_item_data_destroy(item);
 if(rc!=UDS_SUCCESS&&unread&&!iconOnly){
  if(!notificationKey.isEmpty())bb::platform::Notification::deleteFromInbox(notificationKey);
  bb::platform::Notification n;state.setValue("notificationKey",n.key());state.sync();
  n.setIconUrl(QUrl::fromLocalFile(QFileInfo(m_assets+"/"+nameOnDisk).canonicalFilePath()));
  n.setTitle(title);n.setBody(preview);n.setTimestamp(time);
  bb::system::InvokeRequest req;req.setTarget(TARGET);req.setAction("bb.action.OPEN");req.setMimeType(MIME);req.setData(id.toUtf8());n.setInvokeRequest(req);n.notify();
 }
 return rc==UDS_SUCCESS;
}
bool TeamsHub::markRead(const QString &id,qint64 through){
 QSettings state("BB10Toolkit","Teams10");state.sync();state.beginGroup("hubItems");state.beginGroup(id);
 qint64 time=state.value("timestamp",0).toLongLong();
 if(!NotificationCursor::read(time,through))return false;
 return post(id,state.value("title").toString(),state.value("preview").toString(),time,false);
}
void TeamsHub::clear(){
 QDir dir(hubDirectory());
 if(!QFileInfo(dir.path()).isSymLink()){
  foreach(QString file,dir.entryList(QStringList()<<"t10-*.png",QDir::Files))dir.remove(file);
 }
 QSettings state("BB10Toolkit","Teams10");state.remove("hubItems");state.sync();if(m_handle){uds_account_removed(m_handle,ACCOUNT);uds_context_t h=m_handle;uds_close(&h);}m_handle=0;m_attempted=false;bb::platform::Notification::deleteAllFromInbox();}
