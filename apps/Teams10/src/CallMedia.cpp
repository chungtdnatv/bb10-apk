#include "CallMedia.hpp"
#include <QtGui/QImage>
#include <QBuffer>
#include <QMutex>
#include <QRegExp>
#include <bb/cascades/Image>
#include <sys/asoundlib.h>
#include <audio/audio_manager_routing.h>
#include <camera/camera_api.h>
#include <openssl/ssl.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netinet/tcp.h>
#include <unistd.h>
#include <signal.h>
#include <time.h>

namespace {
struct Audio {
    snd_pcm_t *pcm;
    unsigned int route;
    int channel;
    Audio():pcm(0),route(0),channel(0) {}
    bool open(bool input) {
        int card=0,device=0;
        channel=input?SND_PCM_CHANNEL_CAPTURE:SND_PCM_CHANNEL_PLAYBACK;
        int mode=input?SND_PCM_OPEN_CAPTURE:SND_PCM_OPEN_PLAYBACK;
        if(audio_manager_snd_pcm_open_preferred(AUDIO_TYPE_VIDEO_CHAT,&pcm,&route,
                &card,&device,mode|SND_PCM_OPEN_NONBLOCK)<0 || !pcm)return false;
        snd_pcm_channel_params_t config;
        memset(&config,0,sizeof(config));
        config.channel=channel;
        config.mode=SND_PCM_MODE_BLOCK;
        config.format.interleave=1;
        config.format.rate=16000;
        config.format.voices=1;
        config.format.format=SND_PCM_SFMT_S16_LE;
        config.start_mode=SND_PCM_START_DATA;
        config.stop_mode=SND_PCM_STOP_STOP;
        config.buf.block.frag_size=640;
        config.buf.block.frags_min=1;
        config.buf.block.frags_max=6;
        return snd_pcm_plugin_params(pcm,&config)>=0 && config.buf.block.frag_size==640
            && snd_pcm_plugin_prepare(pcm,channel)>=0;
    }
    ~Audio() {
        if(pcm){snd_pcm_plugin_flush(pcm,channel);snd_pcm_close(pcm);}
        if(route)audio_manager_free_handle(route);
    }
};

struct Camera {
    camera_handle_t handle;
    QMutex lock;
    QByteArray latest;
    qint64 last;
    bool running;
    Camera():handle(CAMERA_HANDLE_INVALID),last(0),running(false) {}
    ~Camera() {
        if(running)camera_stop_viewfinder(handle);
        if(handle!=CAMERA_HANDLE_INVALID)camera_close(handle);
    }
    static void capture(camera_handle_t,camera_buffer_t *buf,void *ctx) {
        Camera *self=static_cast<Camera*>(ctx);
        if(!buf || !buf->framebuf || buf->frametype!=CAMERA_FRAMETYPE_NV12)return;
        const camera_frame_nv12_t &f=buf->framedesc.nv12;
        if(f.width<320 || f.height<240 || f.stride<f.width || f.uv_stride<f.width)return;
        struct timespec ts;
        clock_gettime(CLOCK_MONOTONIC,&ts);
        qint64 now=qint64(ts.tv_sec)*1000+ts.tv_nsec/1000000;
        QMutexLocker guard(&self->lock);
        if(now-self->last<120)return;
        self->last=now;
        // Downsample each plane separately, keeping interleaved UV pairs together.
        QByteArray dest(320*360,0);
        const unsigned char *base=(const unsigned char*)buf->framebuf;
        for(int y=0;y<360;y++){
            bool chroma=y>=240;
            int row=(chroma?y-240:y)*f.height/240;
            const unsigned char *src=base+(chroma?f.uv_offset+row*f.uv_stride:row*f.stride);
            for(int x=0;x<320;x++){
                int col=chroma?((x/2*f.width/320)*2+x%2):x*f.width/320;
                dest.data()[320*y+x]=src[col];
            }
        }
        self->latest=dest;
    }
    bool open() {
        if(camera_open(CAMERA_UNIT_FRONT,CAMERA_MODE_RW,&handle)!=CAMERA_EOK)return false;
        if(camera_set_vf_mode(handle,CAMERA_VFMODE_VIDEO)!=CAMERA_EOK)return false;
        if(camera_set_vf_property(handle,CAMERA_IMGPROP_CREATEWINDOW,0,
            CAMERA_IMGPROP_WIDTH,640,CAMERA_IMGPROP_HEIGHT,480)!=CAMERA_EOK &&
           camera_set_vf_property(handle,CAMERA_IMGPROP_CREATEWINDOW,0)!=CAMERA_EOK)return false;
        running=camera_start_viewfinder(handle,capture,0,this)==CAMERA_EOK;
        return running;
    }
    QByteArray take(){QMutexLocker guard(&lock);QByteArray v;v.swap(latest);return v;}
};

unsigned int psk(SSL *ssl,const char*,char *name,unsigned int cap,unsigned char *out,unsigned int size) {
    QByteArray *key=static_cast<QByteArray*>(SSL_get_app_data(ssl));
    if(!key || key->size()!=16 || cap<8 || size<16)return 0;
    strcpy(name,"Teams10");memcpy(out,key->constData(),16);return 16;
}
struct Link {
    int fd;
    SSL_CTX *ctx;
    SSL *ssl;
    Link():fd(-1),ctx(0),ssl(0) {}
    ~Link(){if(ssl)SSL_free(ssl);if(ctx)SSL_CTX_free(ctx);if(fd>=0)::close(fd);}
    bool open(const QByteArray &host,QByteArray &key) {
        sockaddr_in addr;
        memset(&addr,0,sizeof(addr));
        addr.sin_family=AF_INET;addr.sin_port=htons(49310);
        if(inet_pton(AF_INET,host.constData(),&addr.sin_addr)!=1)return false;
        fd=socket(AF_INET,SOCK_STREAM,0);
        if(fd<0)return false;
        timeval timeout={2,0};int one=1;
        if(setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof(timeout)) ||
           setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof(timeout)))return false;
        setsockopt(fd,IPPROTO_TCP,TCP_NODELAY,&one,sizeof(one));
        if(::connect(fd,(sockaddr*)&addr,sizeof(addr)))return false;
        ctx=SSL_CTX_new(TLSv1_2_client_method());
        if(!ctx || !SSL_CTX_set_cipher_list(ctx,"PSK-AES128-CBC-SHA"))return false;
        SSL_CTX_set_psk_client_callback(ctx,psk);
        ssl=SSL_new(ctx);
        if(!ssl || !SSL_set_fd(ssl,fd))return false;
        SSL_set_app_data(ssl,&key);
        return SSL_connect(ssl)==1;
    }
    bool send(const QByteArray &data){return SSL_write(ssl,data.constData(),data.size())==data.size();}
    bool receive(char *dst,int n) {
        while(n>0){int got=SSL_read(ssl,dst,n);if(got<=0)return false;dst+=got;n-=got;}
        return true;
    }
};
}

void CallMedia::begin(const QString &host,const QString &key,const QString &link,bool camera) {
    if(isRunning())return;
    if(!QRegExp("[0-9a-fA-F]{32}").exactMatch(key.trimmed()) ||
       !link.startsWith("https://teams.microsoft.com/l/call/0/0?users=") || link.size()>840){
        emit notice(QString::fromUtf8("Kiểm tra UPN và mã ghép nối 32 ký tự."));return;
    }
    address=host.trimmed().toLatin1();secret=QByteArray::fromHex(key.trimmed().toLatin1());
    url=link.toLatin1();video=camera;stopped.fetchAndStoreOrdered(0);
    emit notice(QString::fromUtf8("Đang kết nối máy Linux…"));
    start();emit stateChanged();
}
void CallMedia::display(const QByteArray &rgb) {
    if(stopped || !isRunning() || rgb.size()!=320*240*3)return;
    QImage img((const uchar*)rgb.constData(),320,240,QImage::Format_RGB888);
    QBuffer png;
    if(png.open(QIODevice::WriteOnly) && img.save(&png,"PNG"))
        emit picture(QVariant::fromValue(bb::cascades::Image(png.data())));
}
void CallMedia::run() {
    sigset_t set;sigemptyset(&set);sigaddset(&set,SIGPIPE);pthread_sigmask(SIG_BLOCK,&set,0);
    Link link;
    bool ok=link.open(address,secret);
    secret.fill(0);
    char ack=0;
    if(!ok || stopped || !link.send(QByteArray(video?"V ":"A ")+url+"\n") ||
       !link.receive(&ack,1) || ack!='K'){
        emit notice(QString::fromUtf8("Không ghép nối được. Kiểm tra IP, mã và chế độ cầu nối."));return;
    }
    if(stopped)return;
    Audio mic,speaker;
    Camera camera;
    if(!mic.open(true)||!speaker.open(false)){
        emit notice(QString::fromUtf8("Không mở được âm thanh 16 kHz. Kiểm tra quyền micro."));return;
    }
    if(video && !camera.open()){
        emit notice(QString::fromUtf8("Không mở được camera trước. Thử gọi thoại."));return;
    }
    emit notice(QString::fromUtf8("Đã nối thiết bị. Xác nhận cuộc gọi trên Teams ở máy tính."));
    int missing=0,withoutVideo=0;
    while(!stopped) {
        QByteArray packet(641,0);
        errno=0;
        int n=snd_pcm_plugin_read(mic.pcm,packet.data()+1,640);
        if(n!=640){
            if(n<0 && n!=-EAGAIN && errno!=EAGAIN)snd_pcm_plugin_prepare(mic.pcm,mic.channel);
            if(++missing>600)break;
            msleep(5);continue;
        }
        missing=0;
        if(video){
            QByteArray pixels=camera.take();
            if(!pixels.isEmpty()){packet[0]=1;packet+=pixels;withoutVideo=0;}
            else if(++withoutVideo>250){emit notice(QString::fromUtf8("Không nhận được hình NV12."));return;}
        }
        char reply[641];
        if(stopped || !link.send(packet) || !link.receive(reply,sizeof(reply)))break;
        if(stopped)break;
        errno=0;
        int written=snd_pcm_plugin_write(speaker.pcm,reply+1,640);
        if(written<0 && written!=-EAGAIN && errno!=EAGAIN)
            snd_pcm_plugin_prepare(speaker.pcm,speaker.channel);
        if(reply[0]){
            QByteArray rgb(320*240*3,0);
            if(!video || !link.receive(rgb.data(),rgb.size()))break;
            emit frame(rgb);
        }
    }
    if(stopped){
        QByteArray done(641,0);done[0]='X';
        if(link.send(done))SSL_shutdown(link.ssl);
    }
    emit notice(QString::fromUtf8(stopped?"Đã ngắt thiết bị.":"Đường truyền hoặc âm thanh bị gián đoạn."));
}
