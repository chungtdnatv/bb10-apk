#include "CallBridge.hpp"
#include "qr/qrcodegen.h"
#include <bb/cascades/Image>
#include <bb/system/Clipboard>
#include <QtGui/QImage>
#include <QBuffer>

static bool isCall(const QString &link) {
    return link.startsWith("https://teams.microsoft.com/l/call/0/0?users=") && link.size() <= 840;
}

bool CallBridge::copyLink(const QString &link) const {
    if (!isCall(link)) return false;
    bb::system::Clipboard clipboard;
    clipboard.clear();
    return clipboard.insert("text/plain", link.toUtf8());
}

QVariant CallBridge::qr(const QString &link) const {
    if (!isCall(link)) return QVariant();
    // Keep contact information in memory only. Four clear modules on each side.
    uint8_t scratch[qrcodegen_BUFFER_LEN_MAX], code[qrcodegen_BUFFER_LEN_MAX];
    if (!qrcodegen_encodeText(link.toUtf8().constData(), scratch, code,
            qrcodegen_Ecc_MEDIUM, 1, 40, qrcodegen_Mask_AUTO, true)) return QVariant();
    const int modules = qrcodegen_getSize(code);
    const int scale = 6, side = (modules + 8) * scale;
    QImage pixels(side, side, QImage::Format_RGB32);
    if (pixels.isNull()) return QVariant();
    pixels.fill(0xffffffff);
    for (int y=0; y<modules; ++y)
        for (int x=0; x<modules; ++x)
            if (qrcodegen_getModule(code, x, y))
                for (int j=0; j<scale; ++j)
                    for (int i=0; i<scale; ++i)
                        pixels.setPixel((x+4)*scale+i, (y+4)*scale+j, 0xff000000);
    QBuffer png;
    if (!png.open(QIODevice::WriteOnly) || !pixels.save(&png, "PNG")) return QVariant();
    return QVariant::fromValue(bb::cascades::Image(png.data()));
}
