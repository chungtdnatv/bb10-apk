#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cmake -S . -B build/native -DCMAKE_TOOLCHAIN_FILE=/opt/bb10-toolchain.cmake -DCMAKE_BUILD_TYPE=Release
cmake --build build/native --parallel "${BB10_BUILD_JOBS:-3}"
arm-unknown-nto-qnx6.5.0eabi-strip --strip-unneeded build/native/arm/VietTV10.so
PYTHONPATH="$(cd ../.. && pwd)${PYTHONPATH:+:$PYTHONPATH}" python3 -m bb10kit.scaffold "$PWD"
python3 tests/test_channels.py
python3 tests/check_qml_sdk.py
python3 tests/check_qml_handlers.py
if command -v node >/dev/null 2>&1; then
    node --test tests/ui.test.cjs
else
    echo "SKIP: Node.js is unavailable in the BB10 SDK image; run tests/ui.test.cjs on the host."
fi
