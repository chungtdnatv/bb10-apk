cmake_minimum_required(VERSION 3.20)
project(Anki10 LANGUAGES C CXX)
set_property(GLOBAL PROPERTY TARGET_SUPPORTS_SHARED_LIBS TRUE)
include(BB10Qt4)
set(CMAKE_CXX_STANDARD 98)
add_definitions(-DUSE_FILE32API -DNOUNCRYPT)
qt4_wrap_cpp(OTA_MOC "${CMAKE_CURRENT_SOURCE_DIR}/../../shared/ota/OtaUpdater.hpp")
qt4_wrap_cpp(APP_MOC src/Bridge.hpp)
add_library(Anki10 SHARED ${APP_MOC} src/Bridge.cpp src/Study.cpp src/Import.cpp src/minizip/unzip.c src/minizip/ioapi.c ../../shared/ota/OtaUpdater.cpp ${OTA_MOC} src/main.cpp cmake/qnx-dso.c)
target_sources(Anki10 PRIVATE "$ENV{QNX_TARGET}/armle-v7/lib/crti.o" "$ENV{QNX_TARGET}/armle-v7/lib/crtn.o")
set_target_properties(Anki10 PROPERTIES PREFIX "" SUFFIX ".so"
    LIBRARY_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/arm")
target_link_libraries(Anki10 PRIVATE bbcascades QtDeclarative QtScript QtSvg QtSql
    QtXmlPatterns QtGui QtNetwork QtCore bb bbsystem bbdata curl ssl crypto socket sqlite3 z cpp m bps c)
# Cascades launches a shared ELF with e_entry pointing to main, not an
# ordinary shared library with e_entry=0.
target_link_options(Anki10 PRIVATE -Wl,-z,defs -Wl,-e,main -Wl,-soname,Anki10.so
    -Wl,-init,_init -Wl,-fini,_fini -Wl,-z,now
    "-Wl,-T,${CMAKE_CURRENT_SOURCE_DIR}/cmake/bb10-exidx.ld")
