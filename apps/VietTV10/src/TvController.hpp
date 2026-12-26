#ifndef VIETTV10_TV_CONTROLLER_HPP
#define VIETTV10_TV_CONTROLLER_HPP
#include <QObject>
#include <QStringList>
#include <QVariantList>
#include <QVariantMap>
#include <QSet>
#include <QTimer>
#include <bb/multimedia/MediaPlayer>

class TvController : public QObject {
    Q_OBJECT
    Q_PROPERTY(int volume READ volume WRITE setVolume NOTIFY volumeChanged)
    Q_PROPERTY(bool playing READ playing NOTIFY playbackChanged)
    Q_PROPERTY(bool busy READ busy NOTIFY playbackChanged)
    Q_PROPERTY(bool favoritesOnly READ favoritesOnly NOTIFY favoritesChanged)
    Q_PROPERTY(QString status READ status NOTIFY playbackChanged)
    Q_PROPERTY(QString currentChannelId READ currentChannelId NOTIFY playbackChanged)
    Q_PROPERTY(QString currentName READ currentName NOTIFY playbackChanged)
    Q_PROPERTY(QVariantList visibleChannels READ visibleChannels NOTIFY channelsChanged)
    Q_PROPERTY(QVariantList favorites READ favorites NOTIFY favoritesChanged)
    Q_PROPERTY(QStringList groups READ groups NOTIFY channelsChanged)
    Q_PROPERTY(QString selectedGroup READ selectedGroup WRITE setSelectedGroup NOTIFY channelsChanged)
    Q_PROPERTY(QVariantList quickChannels READ quickChannels NOTIFY channelsChanged)
    Q_PROPERTY(bool overlayVisible READ overlayVisible NOTIFY overlayChanged)
    Q_PROPERTY(bool fitScreen READ fitScreen WRITE setFitScreen NOTIFY fitScreenChanged)
    // 0 = "Tự động (phủ đầy màn hình)", 1 = "Tỉ lệ chuẩn": the About sheet's radio buttons bind
    // to this, so they always show the mode in use (a DropDown could not be driven from QML).
    Q_PROPERTY(int displayMode READ displayMode WRITE setDisplayMode NOTIFY fitScreenChanged)
    Q_PROPERTY(QVariantList displayModes READ displayModes CONSTANT)
    // About sheet: the author.
    Q_PROPERTY(QString authorName READ authorName CONSTANT)
    Q_PROPERTY(QString authorEmail READ authorEmail CONSTANT)
public:
    explicit TvController(QObject *parent = 0);
    ~TvController();
    int volume() const { return m_volume; }
    void setVolume(int value);
    bool playing() const { return m_playing; }
    bool busy() const { return m_busy; }
    bool favoritesOnly() const { return m_favoritesOnly; }
    QString currentChannelId() const { return m_currentId; }
    QString currentName() const { return m_currentName; }
    QString status() const { return m_status; }
    QVariantList visibleChannels() const;
    QVariantList favorites() const;
    QStringList groups() const;
    QString selectedGroup() const { return m_group; }
    QVariantList quickChannels() const;
    bool overlayVisible() const { return m_overlay; }
    bool fitScreen() const { return m_fitScreen; }
    int displayMode() const { return m_fitScreen ? 0 : 1; }
    void setDisplayMode(int mode) { setFitScreen(mode==0); }
    // Display mode: true scales every stream to fill the screen edge to edge, false keeps
    // the broadcast's aspect ratio (bars instead of stretched faces) and fits it in view.
    Q_INVOKABLE QVariantList displayModes() const;
    Q_INVOKABLE void setFitScreen(bool fit);
    Q_INVOKABLE void toggleFitScreen();
    void setSelectedGroup(const QString &group);
    Q_INVOKABLE void setChannels(const QVariantList &channels);
    Q_INVOKABLE void initialize();
    Q_INVOKABLE void playChannel(const QString &id);
    // Starts the pending channel once the video window exists (its group is known).
    Q_INVOKABLE void startVideo(const QString &windowGroup);
    Q_INVOKABLE void stop();
    Q_INVOKABLE QString takeResumeChannel();   // channel to play again when the window comes back
    Q_INVOKABLE void toggleFavoritesOnly();
    Q_INVOKABLE void setFavoritesOnly(bool enabled);
    Q_INVOKABLE void setFavorite(const QString &id, bool favorite);
    Q_INVOKABLE bool isFavorite(const QString &id) const;
    Q_INVOKABLE void search(const QString &text);
    Q_INVOKABLE void showAllChannels();
    Q_INVOKABLE void toggleOverlay();
    Q_INVOKABLE void showOverlay();
    Q_INVOKABLE void hideOverlay();
    Q_INVOKABLE void setFullscreen(bool fullscreen);
    // The BBM PIN shown in the About sheet is public: it only finds the author on BBM.
    QString authorName() const;
    QString authorEmail() const;
    Q_INVOKABLE bool setClipboard(const QString &text) const;
signals:
    void channelsChanged();
    void favoritesChanged();
    void volumeChanged();
    void playbackChanged();
    void overlayChanged();
    void fitScreenChanged();
private slots:
    void mediaError(bb::multimedia::MediaError::Type error, unsigned int position);
    void mediaStateChanged(bb::multimedia::MediaState::Type state);
    void playbackCompleted();
    void sourceStalled();
private:
    bb::multimedia::MediaPlayer *m_player;
    QVariantList m_channels;
    QStringList m_favorites;
    QString m_group, m_query, m_currentId, m_currentName, m_status;
    QString m_dataPath, m_modePath;
    bool m_playing, m_busy, m_favoritesOnly, m_overlay, m_fitScreen, m_initialized;
    QTimer *m_stallTimer;                      // a stream that neither starts nor fails
    QStringList m_sources;
    int m_sourceIndex;                         // address being tried for the current channel
    QString m_windowGroup;
    QString m_resumeId;
    bool m_pendingStart;
    bool m_sourceActive;
    int m_volume;
    void resetSource();
    void startSource();
    bool nextSource();                         // false when the channel has no address left
    QVariantMap find(const QString &id) const;
    bool matches(const QVariantMap &row) const;
    void persistFavorites();
    void loadFavorites();
};
#endif
