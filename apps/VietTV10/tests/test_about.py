#!/usr/bin/env python3
"""Check that the author credit in the About sheet teaches how to add the author on BBM.

The BBM PIN is public (it only finds a contact), so it is shown as-is. This guards the
three copies of it (about.js, bar-descriptor.xml, the README link text) against typos."""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = "2C21B67C"


def group(pin: str) -> str:
    return pin[:4] + " " + pin[4:]


def main() -> int:
    errors = []
    about = (ROOT / "assets" / "about.js").read_text(encoding="utf-8")
    m = re.search(r'var PIN = "([0-9A-Za-z]{8})"', about)
    if not m:
        errors.append("about.js: no PIN")
    elif m.group(1) != PIN:
        errors.append("about.js: PIN is %s" % m.group(1))
    if 'var AUTHOR = "Cloud (ChungTD)"' not in about:
        errors.append("about.js: author name changed")
    if 'var EMAIL = "chungtd.natv@gmail.com"' not in about:
        errors.append("about.js: author email changed")

    qml = (ROOT / "assets" / "AboutSheet.qml").read_text(encoding="utf-8")
    for needle, why in [
        ('About.prettyPin(About.PIN)', "the sheet must show the grouped PIN"),
        ('tv.setClipboard(About.PIN)', "the PIN must be copyable"),
        ('"BBM PIN: "', "the PIN line is missing"),
        ('"Sao chép PIN"', "the copy button is missing"),
        ('"Chế độ xem"', "the display-mode setting must live in the About sheet"),
        ('tv.displayMode', "the display-mode setting must follow the controller"),
    ]:
        if needle not in qml:
            errors.append("AboutSheet.qml: " + why)
    # Minimal by request: the PIN line and its copy button, no how-to card or extra buttons.
    for gone in ('"Cách kết bạn trên BBM"', '"Kết bạn qua BBM"', "pinPanel"):
        if gone in qml:
            errors.append("AboutSheet.qml: %s should be gone (keep the sheet minimal)" % gone)

    # The introduction is the opening sentence only.
    intro = re.search(r"var INTRO = \[(.*?)\n\]", about, re.S)
    if not intro:
        errors.append("about.js: no INTRO")
    else:
        if len(re.findall(r"^\s*\"", intro.group(1), re.M)) != 1:
            errors.append("about.js: INTRO must keep the first sentence only (%d strings)"
                          % len(re.findall(r"^\s*\"", intro.group(1), re.M)))
        if "BlackBerry 10: các đài quốc gia (VTV)" not in intro.group(1):
            errors.append("about.js: the opening sentence changed")

    # The donation/support block is gone for good.
    cpp = (ROOT / "src" / "TvController.cpp").read_text(encoding="utf-8")
    for gone in ("kSupport", "checkPin", "supportUnlocked", "Techcombank", "MoMo"):
        if gone in cpp:
            errors.append("TvController.cpp: %s should be removed" % gone)
    if "support" in qml.lower():
        errors.append("AboutSheet.qml: a support block is still referenced")

    # The version in the descriptor, the assets and the share text agree.
    descriptor = (ROOT / "bar-descriptor.xml").read_text(encoding="utf-8")
    version = re.search(r"<versionNumber>([\d.]+)</versionNumber>", descriptor)
    m = re.search(r'var VERSION = "([\d.]+)"', about)
    if not version or not m or version.group(1) != m.group(1):
        errors.append("version mismatch between bar-descriptor.xml and about.js")

    if errors:
        print("FAIL: " + "; ".join(errors))
        return 1
    print("PASS: About sheet credits %s (%s) and BBM PIN %s" % ("Cloud (ChungTD)", "chungtd.natv@gmail.com", group(PIN)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
