#include "TeamsNative.hpp"
#include <bb/system/Clipboard>
#include "TeamsRequestPolicy.hpp"
#include "NotificationCursor.hpp"
#include "FeaturePolicy.hpp"
#include "BuildVersion.hpp"
#include <QDir>
#include <QCoreApplication>
#include <QUuid>
#include <QFileInfo>
#include <QFile>
#include <QTemporaryFile>
#include <QStringList>
#include <QtGui/QImage>
#include <QtGui/QImageReader>
#include <QBuffer>
#include <QCryptographicHash>
#include <bb/data/JsonDataAccess>
#include <bb/system/InvokeManager>
#include <bb/system/InvokeRequest>
#include <bb/system/InvokeTargetReply>
#include <bb/system/InvokeReplyError>
#include <sys/stat.h>
#include <QUrl>
#include <QRegExp>
#include <QDateTime>
#include <QTimer>
#include <curl/curl.h>
#include <openssl/ssl.h>
#include <openssl/sha.h>
#include <string>

namespace {
const size_t MAX_BODY=4*1024*1024;
QString chatImageKey(const QString &account,const QString &url) {
    QByteArray input=(account+"\n"+url).toUtf8();unsigned char digest[SHA256_DIGEST_LENGTH];
    SHA256(reinterpret_cast<const unsigned char *>(input.constData()),input.size(),digest);
    return QString::fromLatin1(QByteArray(reinterpret_cast<const char *>(digest),sizeof(digest)).toHex());
}
struct Transfer { std::string body; QVariantMap headers; size_t limit; Transfer():limit(MAX_BODY){} };
size_t receiveBody(char *ptr,size_t size,size_t nmemb,void *data) {
    Transfer *out=static_cast<Transfer *>(data);
    size_t n=size*nmemb;
    if (n>out->limit || out->body.size()>out->limit-n) return 0;
    out->body.append(ptr,n); return n;
}
size_t receiveHeader(char *ptr,size_t size,size_t nmemb,void *data) {
    Transfer *out=static_cast<Transfer *>(data);
    QByteArray line(ptr,(int)(size*nmemb));
    int colon=line.indexOf(':');
    if(colon>0) {
        QByteArray name=line.left(colon).toLower();
        if(name=="retry-after"||name=="location")out->headers[QString::fromLatin1(name)]=QString::fromLatin1(line.mid(colon+1).trimmed());
    }
    return size*nmemb;
}
int progress(void *data,double,double,double,double) {
    return static_cast<TeamsWorker *>(data)->cancelled.fetchAndAddOrdered(0)!=0;
}
CURLcode tlsOptions(CURL *,void *ctx,void *) {
    // SDK curl negotiates TLS1.2 using SSLv23_client_method. Disable older versions.
    SSL_CTX_set_options(static_cast<SSL_CTX *>(ctx),SSL_OP_NO_SSLv2|SSL_OP_NO_SSLv3|SSL_OP_NO_TLSv1|SSL_OP_NO_TLSv1_1);
    return CURLE_OK;
}
bool safeRequest(const TeamsRequest &r) {
    QUrl url(r.url);
    if (url.scheme()!="https" || !url.userInfo().isEmpty() || !url.fragment().isEmpty() || url.port(443)!=443) return false;
    if (r.method!="GET" && r.method!="POST" && r.method!="PUT") return false;
    if (r.body.toUtf8().size()>64*1024) return false;
    TeamsRequestPolicy::Service service=TeamsRequestPolicy::route(url.host().toLower().toStdString(),std::string(url.encodedPath().constData()),r.method.toStdString());
    if(service==TeamsRequestPolicy::Denied)return false;
    if(service==TeamsRequestPolicy::GraphUpload && (r.upload.isEmpty()||r.upload.size()>8*1024*1024))return false;
    if(service==TeamsRequestPolicy::ChatImage) {
        QString token=r.headers.value("X-Teams10-Media-Token").toString();
        if(token.isEmpty()||token.size()>16384||!QRegExp("[A-Za-z0-9._~-]+").exactMatch(token))return false;
        if(!QRegExp("[a-f0-9]{64}").exactMatch(r.headers.value("X-Teams10-Cache-Key").toString()))return false;
        if(r.headers.contains("Authorization"))return false;
    }
    if(service==TeamsRequestPolicy::OAuth && r.headers.contains("Authorization"))return false;
    for (QVariantMap::const_iterator i=r.headers.constBegin();i!=r.headers.constEnd();++i) {
        bool mediaHeader=service==TeamsRequestPolicy::ChatImage&&(i.key()=="X-Teams10-Media-Token"||i.key()=="X-Teams10-Cache-Key");
        if (!mediaHeader && i.key()!="Authorization" && i.key()!="Content-Type" && i.key()!="Accept") return false;
        if (i.value().toString().contains('\r') || i.value().toString().contains('\n')) return false;
    }
    return true;
}
}
void TeamsWorker::run() {
    if (cancelled.fetchAndAddOrdered(0)) { error="Request cancelled"; return; }
    if (!safeRequest(request)) { error="Blocked unexpected URL, method or headers"; return; }
    CURL *curl=curl_easy_init();
    if (!curl) { error="Cannot initialize HTTPS"; return; }
    QByteArray url=request.url.toUtf8(), data=request.method=="PUT"?request.upload:request.body.toUtf8(), ca=caFile.toUtf8();
    struct curl_slist *headers=0;
    QUrl requestUrl(request.url);
    TeamsRequestPolicy::Service service=TeamsRequestPolicy::route(requestUrl.host().toStdString(),requestUrl.encodedPath().constData(),request.method.toStdString());
    bool photo=service==TeamsRequestPolicy::Photo,chatImage=service==TeamsRequestPolicy::ChatImage;
    if(chatImage)headers=curl_slist_append(headers,("Cookie: skypetoken_asm="+request.headers.value("X-Teams10-Media-Token").toString()).toUtf8().constData());
    if(photo) {
        QString bearer=request.headers.value("Authorization").toString();
        if(bearer.startsWith("Bearer ")) {
            QByteArray cookie="Cookie: authtoken=Bearer%3D"+QUrl::toPercentEncoding(bearer.mid(7))+"%26Origin%3Dhttps%3A%2F%2Fteams.microsoft.com";
            headers=curl_slist_append(headers,cookie.constData());
            headers=curl_slist_append(headers,"Referer: https://teams.microsoft.com/");
        }
    }
    for (QVariantMap::const_iterator i=request.headers.constBegin();i!=request.headers.constEnd();++i) {
        if(i.key().startsWith("X-Teams10-"))continue;
        headers=curl_slist_append(headers,(i.key()+": "+i.value().toString()).toUtf8().constData());
    }
    headers=curl_slist_append(headers,"Accept-Encoding: identity");
    headers=curl_slist_append(headers,"Expect:");
    Transfer transfer;
    if(chatImage)transfer.limit=8*1024*1024;
    char errorBuffer[CURL_ERROR_SIZE]={0};
    curl_easy_setopt(curl,CURLOPT_URL,url.constData());
    curl_easy_setopt(curl,CURLOPT_HTTPHEADER,headers);
    curl_easy_setopt(curl,CURLOPT_USERAGENT,"Teams10/" TEAMS10_BUILD_VERSION " (BB10 native)");
    curl_easy_setopt(curl,CURLOPT_NOSIGNAL,1L);
    const bool history=service==TeamsRequestPolicy::ChatService && request.method=="GET";
    const bool grant=request.headless&&service==TeamsRequestPolicy::OAuth;
    curl_easy_setopt(curl,CURLOPT_CONNECTTIMEOUT,(grant||history||photo||chatImage)?7L:15L);
    curl_easy_setopt(curl,CURLOPT_TIMEOUT,grant?12L:history?16L:photo?12L:40L);
    curl_easy_setopt(curl,CURLOPT_FOLLOWLOCATION,0L);
    curl_easy_setopt(curl,CURLOPT_PROTOCOLS,(long)CURLPROTO_HTTPS);
    curl_easy_setopt(curl,CURLOPT_SSL_VERIFYPEER,1L);
    curl_easy_setopt(curl,CURLOPT_SSL_VERIFYHOST,2L);
    curl_easy_setopt(curl,CURLOPT_CAINFO,ca.constData());
    curl_easy_setopt(curl,CURLOPT_SSL_CTX_FUNCTION,tlsOptions);
    curl_easy_setopt(curl,CURLOPT_ERRORBUFFER,errorBuffer);
    curl_easy_setopt(curl,CURLOPT_WRITEFUNCTION,receiveBody);
    curl_easy_setopt(curl,CURLOPT_WRITEDATA,&transfer);
    curl_easy_setopt(curl,CURLOPT_HEADERFUNCTION,receiveHeader);
    curl_easy_setopt(curl,CURLOPT_HEADERDATA,&transfer);
    curl_easy_setopt(curl,CURLOPT_NOPROGRESS,0L);
    curl_easy_setopt(curl,CURLOPT_PROGRESSFUNCTION,progress);
    curl_easy_setopt(curl,CURLOPT_PROGRESSDATA,this);
    if (request.method=="POST"||request.method=="PUT") {
        if(request.method=="PUT")curl_easy_setopt(curl,CURLOPT_CUSTOMREQUEST,"PUT");
        else curl_easy_setopt(curl,CURLOPT_POST,1L);
        curl_easy_setopt(curl,CURLOPT_POSTFIELDS,data.constData());
        curl_easy_setopt(curl,CURLOPT_POSTFIELDSIZE,(long)data.size());
    }
    CURLcode code=curl_easy_perform(curl);
    long responseCode=0;
    curl_easy_getinfo(curl,CURLINFO_RESPONSE_CODE,&responseCode);
    if (code==CURLE_OK) { status=(int)responseCode; if(!chatImage)body=QString::fromUtf8(transfer.body.data(),(int)transfer.body.size()); }
    else error=QString::fromLatin1(errorBuffer[0] ? errorBuffer : curl_easy_strerror(code));
    if(chatImage && code==CURLE_OK && responseCode==200) {
        QByteArray bytes(transfer.body.data(),transfer.body.size());QBuffer buffer(&bytes);buffer.open(QIODevice::ReadOnly);QImageReader reader(&buffer);
        QSize size=reader.size();QByteArray format=reader.format().toLower();
        if((format!="png"&&format!="jpeg"&&format!="jpg"&&format!="gif")||size.width()<1||size.height()<1||size.width()>4096||size.height()>4096||qint64(size.width())*size.height()>12000000) {
            status=0;error="Unsupported image or image too large";
        } else {
            QSize preview=size;preview.scale(1280,1280,Qt::KeepAspectRatio);if(size.width()>1280||size.height()>1280)reader.setScaledSize(preview);
            QImage image=reader.read();
            if(image.isNull()){status=0;error="Invalid chat image";}
            else {
                if(image.width()>1280||image.height()>1280)image=image.scaled(1280,1280,Qt::KeepAspectRatio,Qt::FastTransformation);
                QString dir=QDir::homePath()+"/chat-images";QDir().mkpath(dir);::chmod(dir.toUtf8().constData(),0700);
                QDir cache(dir);QFileInfoList files=cache.entryInfoList(QStringList()<<"*.png",QDir::Files,QDir::Time|QDir::Reversed);
                qint64 total=0;foreach(QFileInfo f,files)total+=f.size();
                while(!files.isEmpty()&&(total>48*1024*1024||files.size()>=128)){QFileInfo f=files.takeFirst();total-=f.size();QFile::remove(f.absoluteFilePath());}
                QString file=dir+"/"+request.headers.value("X-Teams10-Cache-Key").toString()+".png";
                QTemporaryFile temporary(dir+"/image-XXXXXX");
                if(temporary.open()&&image.save(&temporary,"PNG")&&temporary.flush()) {
                    temporary.close();QFile::remove(file);
                    if(QFile::rename(temporary.fileName(),file)){
                        ::chmod(file.toUtf8().constData(),0600);
                        body=QString("{\"image\":\"")+QUrl::fromLocalFile(file).toString()+"\",\"width\":"+QString::number(image.width())+",\"height\":"+QString::number(image.height())+"}";
                    }else {status=0;error="Image cache unavailable";}
                }else {status=0;error="Image cache unavailable";}
            }
        }
    }
    if(photo && code==CURLE_OK && responseCode==200) {
        QByteArray bytes(transfer.body.data(),transfer.body.size());QBuffer buffer(&bytes);buffer.open(QIODevice::ReadOnly);QImageReader reader(&buffer);
        QSize size=reader.size();
        if(size.width()<1||size.height()<1||size.width()>2048||size.height()>2048) {status=0;body="";error="Invalid avatar size";}
        else {
            QImage input=reader.read();
            if(input.isNull()){status=0;body="";error="Invalid avatar image";}
            else {
                QString dir=QDir::homePath()+"/avatars";QDir().mkpath(dir);
                QString file=dir+"/"+QString::fromLatin1(QCryptographicHash::hash(url,QCryptographicHash::Sha1).toHex())+".png";
                QImage out(128,128,QImage::Format_ARGB32);out.fill(0);
                int side=qMin(input.width(),input.height()),left=(input.width()-side)/2,top=(input.height()-side)/2;
                for(int y=0;y<128;y++)for(int x=0;x<128;x++){
                    int dx=2*x+1-128,dy=2*y+1-128;
                    if(dx*dx+dy*dy<128*128)out.setPixel(x,y,input.pixel(left+x*side/128,top+y*side/128));
                }
                if(out.save(file,"PNG")) {::chmod(file.toUtf8().constData(),0600);body="{\"avatar\":\""+QUrl::fromLocalFile(file).toString()+"\"}";}else {status=0;body="";error="Avatar cache unavailable";}
            }
        }
    }
    responseHeaders=transfer.headers;
    curl_slist_free_all(headers); curl_easy_cleanup(curl);
}
TeamsNative::TeamsNative(QObject *parent,bool headless):QObject(parent),m_worker(0),m_db(0),m_settings("BB10Toolkit","Teams10"),m_recovery(false),m_backgroundArmed(false),m_headless(headless) {
    if(!headless)connect(QCoreApplication::instance(),SIGNAL(aboutToQuit()),this,SLOT(handoffOnExit()));
    if(QFileInfo("data/teams10_crash.flag").exists()){
        m_recovery=true;if(!headless)QFile::remove("data/teams10_crash.flag");recordEvent("recovery-mode");
    }
    curl_global_init(CURL_GLOBAL_DEFAULT);
    QTimer *pollTimer=new QTimer(this);connect(pollTimer,SIGNAL(timeout()),this,SIGNAL(pollTick()));pollTimer->start(30000);
    m_invoke=new bb::system::InvokeManager(this);
    connect(m_invoke,SIGNAL(invoked(const bb::system::InvokeRequest&)),this,SLOT(invoked(const bb::system::InvokeRequest&)));
    m_ca=QDir::currentPath()+"/app/native/assets/certs/cacert.pem";
    QString path=QDir::homePath()+"/teams10-cache.sqlite";
    if (sqlite3_open(path.toUtf8().constData(),&m_db)!=SQLITE_OK) {
        if (m_db) sqlite3_close(m_db); m_db=0;
    }
    if (m_db) sqlite3_busy_timeout(m_db,250);
    if (m_db) sqlite3_exec(m_db,"CREATE TABLE IF NOT EXISTS cache(account TEXT NOT NULL,resource TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(account,resource))",0,0,0);
    if (m_headless) m_hub.init();
}
TeamsNative::~TeamsNative() {
    abortAll();
    if (m_worker) { m_worker->wait(); delete m_worker; m_worker=0; }
    if (m_db) sqlite3_close(m_db);
    curl_global_cleanup();
}
static QString localPath(const QString &input){
 return input.startsWith("file:")?QUrl(input).toLocalFile():input;
}
static QString voiceDir(){return QDir::homePath()+"/voice21";}
QString TeamsNative::recordUrl(){
 if(!QDir().mkpath(voiceDir()))return QString();
 return QUrl::fromLocalFile(voiceDir()+"/"+QUuid::createUuid().toString().mid(1,36)+".m4a").toString();
}
void TeamsNative::discardVoice(const QString &input){
 QFileInfo f(localPath(input));
 if(!f.isSymLink()&&f.absolutePath()==voiceDir()&&f.suffix()=="m4a")QFile::remove(f.absoluteFilePath());
}
QString TeamsNative::stageFile(const QString &input){
 m_staged.clear();m_fileName.clear();
 QFileInfo info(localPath(input));
 const QString path=info.canonicalFilePath();
 const QString shared=QDir(QDir::currentPath()+"/shared").canonicalPath();
 if(!info.isFile()||info.isSymLink()||info.size()<=0||info.size()>8*1024*1024)return QString();
 if((shared.isEmpty()||!path.startsWith(shared+"/"))&&info.absolutePath()!=voiceDir())return QString();
 QString name=info.fileName().right(100);
 name.replace(QRegExp("[^a-zA-Z0-9_.-]"),"_");
 if(name.isEmpty()||name.endsWith("."))return QString();
 QFile file(path);
 if(!file.open(QIODevice::ReadOnly))return QString();
 QByteArray bytes=file.read(8*1024*1024+1);
 if(bytes.size()!=info.size()||!file.atEnd())return QString();
 m_staged=bytes;
 m_fileName="Teams10-"+QUuid::createUuid().toString().mid(1,36)+"-"+name;
 return m_fileName;
}
void TeamsNative::dropFile(){m_staged.clear();m_fileName.clear();}
bool TeamsNative::savePhoto(const QString &input){
 QFileInfo source(localPath(input));
 if(source.isSymLink()||source.suffix()!="png"||source.canonicalPath()!=QDir(QDir::homePath()+"/chat-images").canonicalPath()||!source.isFile())return false;
 QString folder=QDir::currentPath()+"/shared/photos";
 return QDir().mkpath(folder)&&QFile::copy(source.absoluteFilePath(),folder+"/Teams10-"+QUuid::createUuid().toString().mid(1,36)+".png");
}
bool TeamsNative::openMicrosoft(const QString &url){
 QUrl u=QUrl::fromEncoded(url.toUtf8(),QUrl::StrictMode);
 if(!u.isValid()||u.scheme()!="https"||!u.userInfo().isEmpty()||u.port(443)!=443)return false;
 QString h=u.host().toLower();
 if(h!="teams.microsoft.com"&&h!="teams.cloud.microsoft"&&h!="onedrive.live.com"&&h!="1drv.ms"&&!h.endsWith(".sharepoint.com"))return false;
 bb::system::InvokeRequest req;
 req.setTarget("sys.browser");req.setAction("bb.action.OPEN");req.setUri(u);
 return m_invoke && m_invoke->invoke(req)!=0;
}
void TeamsNative::request(int id,const QString &method,const QString &url,const QString &body,const QVariantMap &headers) {
    recordEvent("request-queued");
    TeamsRequest r; r.headless=m_headless;r.id=id; r.method=method; r.url=url; r.body=body; r.headers=headers;
    if(method=="PUT"){
        if(m_staged.isEmpty()||url!="https://graph.microsoft.com/v1.0/me/drive/root:/"+m_fileName+":/content"){
            emit completed(id,0,QString(),"No matching selected file",QVariantMap());return;
        }
        r.upload=m_staged;dropFile();
    }
    // Keep history/auth/send responsive when avatar downloads are queued.
    QUrl destination(r.url);
    TeamsRequestPolicy::Service type=TeamsRequestPolicy::route(destination.host().toStdString(),destination.encodedPath().constData(),r.method.toStdString());
    if(m_pending.size()>=64){emit completed(id,0,QString(),"Request queue full; try refresh",QVariantMap());return;}
    r.priority=TeamsRequestPolicy::priority(type);
    int position=0;
    while(position<m_pending.size() && m_pending[position].priority<=r.priority)++position;
    // Yield a media GET to interactive traffic. Never replay a POST or PUT.
    if(m_worker && r.priority==0 && m_worker->request.priority>=2 &&
       m_worker->request.method=="GET" && !m_worker->request.yielded)
        m_worker->cancelled.testAndSetOrdered(0,2);
    m_pending.insert(position,r);
    startNext();
}
void TeamsNative::startNext() {
    if (m_worker || m_pending.isEmpty()) return;
    m_worker=new TeamsWorker;
    m_worker->request=m_pending.takeFirst(); m_worker->caFile=m_ca;
    connect(m_worker,SIGNAL(finished()),this,SLOT(finished()));
    m_worker->start();
}
void TeamsNative::finished() {
    TeamsWorker *done=m_worker; m_worker=0;
    if(done->cancelled.fetchAndAddOrdered(0)==2 && !done->status){
        done->request.yielded=true;
        m_pending.append(done->request);
        done->deleteLater();startNext();return;
    }
    if(done->cancelled.fetchAndAddOrdered(0)==1&&done->request.headers.contains("X-Teams10-Cache-Key")) {
        QFile::remove(QDir::homePath()+"/chat-images/"+done->request.headers.value("X-Teams10-Cache-Key").toString()+".png");
        done->status=0;done->body="";done->error="Request cancelled";
    }
    recordEvent(done->status ? "http-response" : "transport-error");
    emit completed(done->request.id,done->status,done->body,done->error,done->responseHeaders);
    done->deleteLater(); startNext();
}
void TeamsNative::abortAll() {
    dropFile();
    m_pending.clear();
    if (m_worker) m_worker->cancelled.fetchAndStoreOrdered(1);
}
QString TeamsNative::decodeBase64Url(const QString &part) const {
    if(part.size()>32768||!QRegExp("[A-Za-z0-9_-]+").exactMatch(part))return QString();
    QByteArray raw=part.toLatin1();raw.replace('-','+');raw.replace('_','/');while(raw.size()%4)raw+='=';
    return QString::fromUtf8(QByteArray::fromBase64(raw));
}
QString TeamsNative::clientId() const { return m_settings.value("clientId").toString(); }
QString TeamsNative::tenant() const { return m_settings.value("tenant","").toString(); }
void TeamsNative::saveConfig(const QString &client,const QString &tenant) { m_settings.setValue("clientId",client); m_settings.setValue("tenant",tenant); }
QString TeamsNative::loadCache(const QString &account,const QString &resource) {
    if (!m_db || account.isEmpty()) return QString();
    sqlite3_stmt *st=0; QString value;
    if (sqlite3_prepare_v2(m_db,"SELECT data FROM cache WHERE account=? AND resource=?",-1,&st,0)==SQLITE_OK) {
        sqlite3_bind_text(st,1,account.toUtf8().constData(),-1,SQLITE_TRANSIENT);
        sqlite3_bind_text(st,2,resource.toUtf8().constData(),-1,SQLITE_TRANSIENT);
        if (sqlite3_step(st)==SQLITE_ROW) value=QString::fromUtf8((const char *)sqlite3_column_text(st,0));
        sqlite3_finalize(st);
    }
    return value;
}
bool TeamsNative::saveCache(const QString &account,const QString &resource,const QString &data) {
    const QByteArray bytes=data.toUtf8();
    if (!m_db || account.isEmpty() || bytes.size()>4*1024*1024) return false;
    sqlite3_stmt *st=0;
    if (sqlite3_prepare_v2(m_db,"INSERT OR REPLACE INTO cache(account,resource,data) VALUES(?,?,?)",-1,&st,0)!=SQLITE_OK) return false;
    sqlite3_bind_text(st,1,account.toUtf8().constData(),-1,SQLITE_TRANSIENT);
    sqlite3_bind_text(st,2,resource.toUtf8().constData(),-1,SQLITE_TRANSIENT);
    sqlite3_bind_text(st,3,bytes.constData(),bytes.size(),SQLITE_STATIC);
    bool ok=sqlite3_step(st)==SQLITE_DONE; sqlite3_finalize(st); return ok;
}
bool TeamsNative::clearCache() {
    if (!m_db) return false;
    if (sqlite3_exec(m_db,"DELETE FROM cache;",0,0,0)!=SQLITE_OK) return false;
    sqlite3_exec(m_db,"VACUUM;",0,0,0);return true;
}
void TeamsNative::recordEvent(const QString &event) const {
    const QStringList allowed=QStringList()<<"controller-start"<<"controller-ready"<<"controller-error"<<"login-tapped"<<"login-error"<<"request-queued"<<"http-response"<<"transport-error"<<"session-save"<<"session-saved"<<"session-save-error"<<"hub-start"<<"hub-ready"<<"recovery-mode"<<"chat-list-start"<<"chat-list-ready"<<"safe-upgrade";
    if(!allowed.contains(event))return;
    QFile file("data/teams10_startup.log");
    if(file.open(QIODevice::WriteOnly|(file.size()>256*1024?QIODevice::Truncate:QIODevice::Append)))file.write((QString("Teams10 " TEAMS10_BUILD_VERSION ": ")+event+"\n").toUtf8());
}
QString TeamsNative::loadSession(){return m_session.load();}
bool TeamsNative::saveSession(const QString &json){recordEvent("session-save");bool ok=m_session.save(json);if(ok){m_backgroundArmed=true;m_settings.setValue("backgroundArmed",true);m_settings.sync();}recordEvent(ok?"session-saved":"session-save-error");return ok;}
bool TeamsNative::clearSession(){bool ok=m_session.clear();if(ok){m_backgroundArmed=false;m_settings.setValue("backgroundArmed",false);m_settings.sync();m_hub.clear();QDir dir(QDir::homePath()+"/avatars");foreach(QString f,dir.entryList(QDir::Files))dir.remove(f);QDir images(QDir::homePath()+"/chat-images");foreach(QString f,images.entryList(QDir::Files))images.remove(f);}return ok;}
QString TeamsNative::cachedChatImage(const QString &account,const QString &url) const {
    QUrl destination(url);
    if(account.isEmpty()||destination.scheme()!="https"||!destination.userInfo().isEmpty()||!destination.fragment().isEmpty()||destination.port(443)!=443||TeamsRequestPolicy::route(destination.host().toStdString(),destination.encodedPath().constData(),"GET")!=TeamsRequestPolicy::ChatImage)return QString();
    QString key=chatImageKey(account,url);
    QString file=QDir::homePath()+"/chat-images/"+key+".png";
    return QFileInfo(file).isFile()?QUrl::fromLocalFile(file).toString():QString();
}
void TeamsNative::requestChatImage(int id,const QString &url,const QString &account,const QString &token,const QString &original) {
    QVariantMap headers;headers["Accept"]="image/png,image/jpeg,image/gif";
    headers["X-Teams10-Media-Token"]=token;
    headers["X-Teams10-Cache-Key"]=chatImageKey(account,original);
    request(id,"GET",url,QString(),headers);
}
void TeamsNative::releaseSession(){m_session.release();}
QString TeamsNative::pendingChat() const{return m_pendingChat;}
void TeamsNative::clearPendingChat(){m_pendingChat.clear();}
void TeamsNative::invoked(const bb::system::InvokeRequest &request){
 if(request.action()=="com.bb10toolkit.Teams10.RUN"){emit serviceWake();return;}
 if(request.mimeType()!="application/vnd.teams10.chat")return;
 bb::data::JsonDataAccess json;QVariantMap data=json.loadFromBuffer(request.data()).toMap();
 QString id=data.value("attributes").toMap().value("sourceId").toString();
 if(id.isEmpty())id=QString::fromUtf8(request.data());
 if(id.size()>2048||(!id.startsWith("19:")&&!id.startsWith("8:")&&id!="48:notes"))return;
 m_pendingChat=id;emit openConversation();
}
bool TeamsNative::copyMessage(const QString &text){
 if(text.isEmpty())return false;
 bb::system::Clipboard board;
 board.clear();
 return board.insert("text/plain",text.toUtf8());
}
bool TeamsNative::observeChat(const QString &account,const QVariantMap &chat,bool visible){
 QString id=chat.value("id").toString(),stamp=chat.value("stamp").toString();qint64 time=chat.value("timestamp").toLongLong();
 if(account.isEmpty()||id.isEmpty()||stamp.isEmpty()||time<=0)return false;
 QString resource="observed:"+id,old=loadCache(account,resource);int newline=old.indexOf('\n');
 qint64 previous=newline>=0?old.left(newline).toLongLong():0;
 if(previous>time)return false;
 bool shouldNotify=NotificationCursor::notify(NotificationCursor::baseline(previous,chat.value("baseline").toLongLong()),old.mid(newline+1).toStdString(),time,stamp.toStdString(),chat.value("own").toBool(),visible);
 const QString key="unread:"+id;
 const bool wasUnread=loadCache(account,key)=="1";
 bool unread=wasUnread;
 if(shouldNotify)unread=true;
 if(visible||chat.value("own").toBool())unread=false;
 const bool iconOnly=chat.value("iconOnly").toBool();
 if(iconOnly){
  if(wasUnread&&previous==time&&backgroundEnabled())
   m_hub.post(id,chat.value("title").toString().left(160),chat.value("preview").toString().left(500),time,true,chat.value("faces").toStringList(),chat.value("group").toBool(),true);
  return wasUnread;
 }
 if(backgroundEnabled()&&shouldNotify){
  QString title=chat.value("title").toString(),preview=chat.value("preview").toString();
  m_hub.post(id,title.left(160),preview.left(500),time,true,chat.value("faces").toStringList(),chat.value("group").toBool());
 }
 if(unread!=wasUnread)saveCache(account,key,unread?"1":"0");
 if(previous!=time||old.mid(newline+1)!=stamp)saveCache(account,resource,QString::number(time)+"\n"+stamp);
 return unread;
}
void TeamsNative::markChatRead(const QString &account,const QString &id,qint64 through){
 if(account.isEmpty()||id.isEmpty()||through<=0)return;
 if(loadCache(account,"observed:"+id).section('\n',0,0).toLongLong()<=through)saveCache(account,"unread:"+id,"0");
 m_hub.markRead(id,through);
}
QString TeamsNative::avatar(const QString &name,const QString &source){
 // Bundled PNG + Cascades Label. Never initialize Qt's font/raster painter here.
 QByteArray hash=QCryptographicHash::hash((name+source).toUtf8(),QCryptographicHash::Sha1);
 return QString("asset:///images/avatar-%1.png").arg((unsigned char)hash.at(0)%8);
}

void TeamsNative::handoffOnExit(){
 if(!backgroundEnabled()||!QFileInfo(QDir::homePath()+"/teams10-session.enc").exists())return;
 m_backgroundArmed=false;
 abortAll();
 m_session.release();
 invokeService();
}
QString TeamsNative::backgroundStatus(){
 m_settings.sync();
 QString last=m_settings.value("lastServicePoll").toString();
 QString state=m_settings.value("serviceStatus").toString();
 QDateTime beat=QDateTime::fromString(m_settings.value("serviceHeartbeat").toString(),Qt::ISODate);
 qint64 age=beat.secsTo(QDateTime::currentDateTime());
 QString note;
 if(state.startsWith("start error"))note="BB10 không mở được dịch vụ nền. Kiểm tra quyền chạy nền.";
 else if(!beat.isValid()||age<0||age>75)note="Chưa nhận được tín hiệu mới từ dịch vụ nền.";
 else if(state=="UI owns session")note="Ứng dụng đang giữ phiên. Dịch vụ nền đang chờ.";
 else if(state=="poll OK")note="Dịch vụ nền đã đồng bộ.";
 else if(state=="throttled")note="Microsoft đang giới hạn tần suất đồng bộ.";
 else if(state=="sign in again"||state=="access denied")note="Cần kiểm tra đăng nhập Microsoft.";
 else note="Dịch vụ nền đang chờ thử lại.";
 if(!last.isEmpty())note+="\nĐồng bộ nền gần nhất "+last;
 return note;
}
void TeamsNative::wakeBackground(){
 if(!m_headless&&backgroundEnabled())invokeService();
}
void TeamsNative::ensureBackground(){
 if(!backgroundEnabled())return;
 m_settings.sync();
 QDateTime beat=QDateTime::fromString(m_settings.value("serviceHeartbeat").toString(),Qt::ISODate);
 qint64 age=beat.secsTo(QDateTime::currentDateTime());
 if(!beat.isValid()||age<0||age>75)invokeService();
}
void TeamsNative::startBackground(){
 if(!backgroundEnabled())return;
 m_backgroundArmed=true;
 invokeService();
 recordEvent("hub-start");m_hub.init();recordEvent("hub-ready");
}
void TeamsNative::invokeService(){
 bb::system::InvokeRequest req;req.setTarget("com.bb10toolkit.Teams10.service");req.setAction("com.bb10toolkit.Teams10.RUN");req.setMimeType("application/vnd.teams10.background");req.setUri(QUrl("headless:teams10"));bb::system::InvokeTargetReply *reply=m_invoke->invoke(req);if(reply)connect(reply,SIGNAL(finished()),this,SLOT(backgroundStarted()));
}
bool TeamsNative::backgroundEnabled() const{return FeaturePolicy::backgroundEnabled();}

QString TeamsNative::cachedAvatar(const QString &url) const{
 QString file=QDir::homePath()+"/avatars/"+QString::fromLatin1(QCryptographicHash::hash(url.toUtf8(),QCryptographicHash::Sha1).toHex())+".png";
 return QFileInfo(file).exists()?QUrl::fromLocalFile(file).toString():QString();
}

void TeamsNative::backgroundStarted(){
 bb::system::InvokeTargetReply *reply=qobject_cast<bb::system::InvokeTargetReply*>(sender());if(!reply)return;
 if(reply->error()!=bb::system::InvokeReplyError::None){m_settings.setValue("serviceStatus",QString("start error %1").arg((int)reply->error()));m_settings.sync();}
 reply->deleteLater();
}

bool TeamsNative::photosEnabled() const{return FeaturePolicy::photosEnabled();}


bool TeamsNative::recoveryMode() const{return m_recovery;}

void TeamsNative::reloadSettings(){m_settings.sync();}
