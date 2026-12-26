#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
sha256sum -c vendor/SHA256SUMS
mkdir -p build
for f in vendor/*gz;do tar xzf "$f" -C build;done
python3 - <<'PY'
from pathlib import Path
import re
o=Path("build/opus-1.4")
src=[]
for f in o.glob("*_sources.mk"):
 for row in f.read_text().replace(chr(92)+chr(10)," ").splitlines():
  if re.match(r"^(CELT|SILK|OPUS)_SOURCES(_FLOAT)?\s*=",row):
   src.extend(str(o/s) for s in row.split("=")[1].split())
Path("build/opus.cmake").write_text("set(opusfiles "+" ".join(sorted(src))+")")
PY
cmake -S . -B build/native -DCMAKE_TOOLCHAIN_FILE=/opt/bb10-toolchain.cmake -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --parallel 5 -- -k
arm-unknown-nto-qnx6.5.0eabi-strip --strip-unneeded build/native/arm/Telegram10{.so,Service}
python3 scripts/package_bar.py
python3 scripts/check_native.py
