#include "TvController.hpp"
#include <bb/multimedia/VideoOutput>
#include <bb/cascades/Application>
#include <bb/cascades/AbstractPane>
#include <bb/cascades/Window>
#include <bb/system/Clipboard>
#include <QDir>
#include <QFile>
#include <QTextStream>
#include <QTimer>
#include <QUrl>
#include <QStringList>
#include <QSet>
#include <QSettings>

using namespace bb::multimedia;
using namespace bb::cascades;

namespace {
// Author of the app (about.js carries the same name for the About sheet).
const char *kAuthorName = "Cloud (ChungTD)";
const char *kAuthorEmail = "chungtd.natv@gmail.com";
}

TvController::TvController(QObject *parent)
    : QObject(parent), m_player(new MediaPlayer(this)), m_playing(false), m_busy(false),
      m_favoritesOnly(false), m_overlay(false), m_fitScreen(true), m_initialized(false),
      m_sourceIndex(0), m_pendingStart(false), m_sourceActive(false) {
    m_volume=qBound(0,QSettings("BB10Toolkit","VietTV10").value("volume",100).toInt(),100);
    m_status = QString::fromUtf8("Đang nạp danh sách kênh…");
    m_dataPath = QDir::homePath() + "/viettv-favorites.txt";
    m_modePath = QDir::homePath() + "/viettv-display-mode.txt";
    QString mode;
    QFile modeFile(m_modePath);
    if (modeFile.open(QIODevice::ReadOnly)) mode = QString::fromAscii(modeFile.read(16)).trimmed();
    m_fitScreen = (mode != "fit");   // Tự động (phủ đầy) unless the user chose Tỉ lệ chuẩn
    connect(m_player, SIGNAL(error(bb::multimedia::MediaError::Type,unsigned int)),
            this, SLOT(mediaError(bb::multimedia::MediaError::Type,unsigned int)));
    connect(m_player, SIGNAL(mediaStateChanged(bb::multimedia::MediaState::Type)),
            this, SLOT(mediaStateChanged(bb::multimedia::MediaState::Type)));
    connect(m_player, SIGNAL(playbackCompleted()), this, SLOT(playbackCompleted()));
    m_stallTimer = new QTimer(this);
    m_stallTimer->setSingleShot(true);
    m_stallTimer->setInterval(20000);
    connect(m_stallTimer, SIGNAL(timeout()), this, SLOT(sourceStalled()));
}

TvController::~TvController() { stop(); }

void TvController::initialize() {
    if (m_initialized) return;
    m_initialized = true;
    loadFavorites();
    emit favoritesChanged();
    if (m_channels.isEmpty()) {
        m_status = QString::fromUtf8("Không đọc được danh sách kênh.");
        emit playbackChanged();
        return;
    }
    QString first;
    for (int i=0; i<m_channels.size(); ++i) {
        QVariantMap row=m_channels.at(i).toMap();
        if (isFavorite(row.value("id").toString())) { first=row.value("id").toString(); break; }
    }
    if (first.isEmpty()) first=m_channels.first().toMap().value("id").toString();
    m_currentId=first;
    m_status=QString::fromUtf8("Đang mở ")+find(first).value("name").toString();
    emit playbackChanged();
}

void TvController::setChannels(const QVariantList &channels) {
    if (m_initialized || !m_channels.isEmpty()) return;
    m_channels=channels;
    emit channelsChanged();
}

QVariantList TvController::quickChannels() const {
    QVariantList rows;
    if (!m_favorites.isEmpty()) {
        for (int i=0; i<m_favorites.size(); ++i) {
            QVariantMap row=find(m_favorites.at(i));
            if (!row.isEmpty()) { row["favorite"]=true; rows.append(row); }
        }
    } else {
        for (int i=0; i<m_channels.size(); ++i) {
            QVariantMap row=m_channels.at(i).toMap(); row["favorite"]=false; rows.append(row);
        }
    }
    return rows;
}

QVariantMap TvController::find(const QString &id) const {
    for (int i=0; i<m_channels.size(); ++i) {
        QVariantMap row=m_channels.at(i).toMap();
        if (row.value("id").toString()==id) return row;
    }
    return QVariantMap();
}

static QString searchKey(const QString &text) {
    QString s=text.toLower().normalized(QString::NormalizationForm_D);
    QString key;
    for (int i=0;i<s.size();++i) {
        QChar c=s.at(i);
        if (c.category()!=QChar::Mark_NonSpacing) key.append(c.unicode()==0x111 ? QChar('d') : c);
    }
    return key.simplified();
}

bool TvController::matches(const QVariantMap &row) const {
    if (m_favoritesOnly && !isFavorite(row.value("id").toString())) return false;
    if (!m_group.isEmpty() && row.value("group").toString()!=m_group) return false;
    if (!m_query.isEmpty()) {
        QString haystack=row.value("name").toString()+" "+row.value("group").toString()+" "+row.value("badge").toString();
        if (!searchKey(haystack).contains(m_query)) return false;
    }
    return true;
}

QVariantList TvController::visibleChannels() const {
    QVariantList rows;
    for (int i=0; i<m_channels.size(); ++i) {
        QVariantMap row=m_channels.at(i).toMap();
        if (matches(row)) { row["favorite"]=isFavorite(row.value("id").toString()); rows.append(row); }
    }
    return rows;
}

QVariantList TvController::favorites() const {
    QVariantList rows;
    for (int i=0; i<m_favorites.size(); ++i) {
        QVariantMap row=find(m_favorites.at(i));
        if (!row.isEmpty()) { row["favorite"]=true; rows.append(row); }
    }
    return rows;
}

QStringList TvController::groups() const {
    QStringList result;
    for (int i=0; i<m_channels.size(); ++i) {
        QString name=m_channels.at(i).toMap().value("group").toString();
        if (!name.isEmpty() && !result.contains(name)) result.append(name);
    }
    result.sort();
    return result;
}

void TvController::setSelectedGroup(const QString &group) {
    if (m_group==group) return;
    m_group=group; emit channelsChanged();
}

void TvController::search(const QString &text) {
    QString value=searchKey(text);
    if (m_query==value) return;
    m_query=value; emit channelsChanged();
}

void TvController::showAllChannels() {
    m_favoritesOnly=false; m_group=QString(); m_query=QString();
    emit favoritesChanged(); emit channelsChanged();
}

void TvController::toggleFavoritesOnly() { setFavoritesOnly(!m_favoritesOnly); }

void TvController::setFavoritesOnly(bool enabled) {
    m_favoritesOnly=enabled;
    m_group=QString(); m_query=QString();
    emit favoritesChanged(); emit channelsChanged();
}

bool TvController::isFavorite(const QString &id) const { return m_favorites.contains(id); }

void TvController::setFavorite(const QString &id, bool favorite) {
    if (find(id).isEmpty()) return;
    int index=m_favorites.indexOf(id);
    if (favorite && index<0) m_favorites.append(id);
    else if (!favorite && index>=0) m_favorites.removeAt(index);
    else return;
    persistFavorites();
    // the favourites list and the quick tiles change too; the browser only reloads the star
    emit favoritesChanged(); emit channelsChanged();
}

void TvController::persistFavorites() {
    QFile file(m_dataPath);
    if (!file.open(QIODevice::WriteOnly|QIODevice::Truncate)) {
        m_status=QString::fromUtf8("Không lưu được danh sách yêu thích."); emit playbackChanged(); return;
    }
    QTextStream stream(&file); stream.setCodec("UTF-8");
    for (int i=0; i<m_favorites.size(); ++i) stream << m_favorites.at(i) << "\n";
    file.close();
}

void TvController::loadFavorites() {
    QFile file(m_dataPath);
    if (!file.open(QIODevice::ReadOnly)) return;
    QTextStream stream(&file); stream.setCodec("UTF-8"); QSet<QString> seen;
    while (!stream.atEnd()) {
        QString id=stream.readLine().trimmed();
        if (!id.isEmpty() && !seen.contains(id) && !find(id).isEmpty()) { m_favorites.append(id); seen.insert(id); }
    }
}

QVariantList TvController::displayModes() const {
    QVariantList rows;
    QVariantMap autoFit; autoFit["label"]=QString::fromUtf8("Tự động (phủ đầy màn hình)"); rows.append(autoFit);
    QVariantMap fit; fit["label"]=QString::fromUtf8("Tỉ lệ chuẩn (không kéo giãn)"); rows.append(fit);
    return rows;
}


void TvController::setFitScreen(bool fit) {
    if (m_fitScreen==fit) return;
    m_fitScreen=fit;
    QFile file(m_modePath);
    if (file.open(QIODevice::WriteOnly|QIODevice::Truncate)) { file.write(fit ? "auto\n" : "fit\n"); file.close(); }
    emit fitScreenChanged();
}

void TvController::toggleFitScreen() { setFitScreen(!m_fitScreen); }

void TvController::resetSource() {
    // stop/reset may themselves emit state changes or errors.
    m_sourceActive=false;
    m_stallTimer->stop();
    m_player->stop();
    m_player->reset();
}

void TvController::playChannel(const QString &id) {
    QVariantMap row=find(id);
    if (row.isEmpty()) return;
    resetSource();
    m_currentId=id; m_currentName=row.value("name").toString();
    m_sources.clear(); m_sources.append(row.value("url").toString());
    QVariantList alts=row.value("alts").toList();
    for (int i=0; i<alts.size(); ++i) m_sources.append(alts.at(i).toString());
    m_sourceIndex=0; m_pendingStart=true;
    m_busy=true; m_playing=false; m_status=QString::fromUtf8("Đang tải ")+m_currentName+"…";
    m_overlay=true; emit playbackChanged(); emit overlayChanged();
}

// The video window only gets its group once the foreign-window control is shown, so the
// page calls this on every group change; the stream starts on the first non-empty one.
void TvController::startVideo(const QString &windowGroup) {
    if (windowGroup.isEmpty()) return;
    // A changed group (the window was recreated after being hidden) must reach the player
    // even when the stream is already running, or the picture stays on the old window.
    if (windowGroup!=m_windowGroup) { m_windowGroup=windowGroup; m_player->setWindowGroupId(m_windowGroup); }
    if (!m_pendingStart) return;
    m_pendingStart=false;
    startSource();
}

void TvController::setVolume(int value) {
    value=qBound(0,value,100);
    if (value==m_volume) return;
    m_volume=value;
    if (m_sourceActive) m_player->setVolume(value/100.0);
    QSettings("BB10Toolkit","VietTV10").setValue("volume",value);
    emit volumeChanged();
}

void TvController::startSource() {
    m_sourceActive=true;
    // Same order as the reference: output first, then the window, then the source.
    MediaError::Type result=m_player->setVideoOutput(VideoOutput::PrimaryDisplay);
    m_player->setWindowId("viettv-live");
    m_player->setWindowGroupId(m_windowGroup);
    if (result==MediaError::None) result=m_player->setSourceUrl(QUrl::fromEncoded(m_sources.at(m_sourceIndex).toUtf8()));
    if (result==MediaError::None) { m_player->setVolume(m_volume/100.0); result=m_player->play(); }
    if (result!=MediaError::None) mediaError(result,0);
    else if (m_sourceActive && m_busy) m_stallTimer->start();
}

QString TvController::authorName() const { return QString::fromUtf8(kAuthorName); }
QString TvController::authorEmail() const { return QString::fromAscii(kAuthorEmail); }

bool TvController::setClipboard(const QString &text) const {
    // bb::system::Clipboard is a plain object (no singleton): it stores into the system
    // clipboard as "text/plain", which is what BB10 apps paste.
    bb::system::Clipboard clipboard;
    clipboard.clear();
    return clipboard.insert("text/plain", text.toUtf8());
}

void TvController::stop() {
    // Only a channel on air or waiting to start is stopped; the app being sent to the card with
    // nothing playing must not say so. The channel is played again when the window comes back.
    bool active=m_busy || m_playing || m_pendingStart;
    m_pendingStart=false;
    resetSource(); m_player->setVideoOutput(VideoOutput::None);
    m_busy=false; m_playing=false;
    if (active && !m_currentId.isEmpty()) {
        m_resumeId=m_currentId;
        m_status=QString::fromUtf8("Đã dừng ")+m_currentName;
    }
    emit playbackChanged();
}

QString TvController::takeResumeChannel() {
    QString id=m_resumeId;
    m_resumeId.clear();
    return id;
}

bool TvController::nextSource() {
    if (m_sourceIndex+1>=m_sources.size()) return false;
    ++m_sourceIndex;
    m_busy=true; m_playing=false;
    m_status=m_currentName+QString::fromUtf8(": đang thử nguồn dự phòng ")+QString::number(m_sourceIndex+1)+"/"+QString::number(m_sources.size())+QString::fromUtf8("…");
    emit playbackChanged();
    startSource();
    return true;
}

// The player neither started nor reported an error (a server that refuses the stream quietly).
void TvController::sourceStalled() {
    if (!m_sourceActive || !m_busy || m_playing) return;
    resetSource();
    if (nextSource()) return;
    m_player->setVideoOutput(VideoOutput::None);
    m_busy=false;
    m_status=QString::fromUtf8("Kênh không phản hồi.");
    emit playbackChanged();
}

void TvController::mediaError(MediaError::Type error, unsigned int) {
    if (!m_sourceActive) return;
    resetSource();
    if (nextSource()) return;
    m_player->setVideoOutput(VideoOutput::None);
    m_busy=false; m_playing=false;
    m_status=QString::fromUtf8("Không mở được luồng kênh này (mã ")+QString::number((int)error)+QString::fromUtf8(").");
    emit playbackChanged();
}

void TvController::mediaStateChanged(MediaState::Type state) {
    if (!m_sourceActive) return;
    if (state==MediaState::Started) {
        m_player->setVolume(m_volume/100.0);
        m_stallTimer->stop();
        m_busy=false; m_playing=true; m_status=QString::fromUtf8("Đang phát trực tiếp"); emit playbackChanged();
    } else if (state==MediaState::Stopped || state==MediaState::Paused) {
        // During startup the watchdog still owns the fallback deadline.
        if (m_busy) return;
        m_playing=false;
        m_status=QString::fromUtf8("Đã ngắt phát. Chạm Thử lại.");
        emit playbackChanged();
    }
}

void TvController::playbackCompleted() {
    if (m_sourceActive) {
        resetSource();
        if (nextSource()) return;
        m_busy=false; m_playing=false;
        m_status=QString::fromUtf8("Luồng đã kết thúc."); emit playbackChanged();
    }
}

void TvController::toggleOverlay() { m_overlay=!m_overlay; emit overlayChanged(); }
void TvController::showOverlay() { if (!m_overlay) {m_overlay=true;emit overlayChanged();} }
void TvController::hideOverlay() { if (m_overlay) {m_overlay=false;emit overlayChanged();} }
void TvController::setFullscreen(bool fullscreen) { if (fullscreen) hideOverlay(); else showOverlay(); }
