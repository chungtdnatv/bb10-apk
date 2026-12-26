cmake_minimum_required(VERSION 3.20)
project(VietTV10 LANGUAGES C CXX)
set_property(GLOBAL PROPERTY TARGET_SUPPORTS_SHARED_LIBS TRUE)
include(BB10Qt4)
include_directories("${CMAKE_CURRENT_SOURCE_DIR}/src")
set(CMAKE_CXX_STANDARD 98)
qt4_wrap_cpp(OTA_MOC "${CMAKE_CURRENT_SOURCE_DIR}/../../shared/ota/OtaUpdater.hpp")
qt4_wrap_cpp(APP_MOC src/TvController.hpp)
add_library(VietTV10 SHARED ../../shared/ota/OtaUpdater.cpp ${OTA_MOC} src/main.cpp src/TvController.cpp ${APP_MOC} cmake/qnx-dso.c)
target_sources(VietTV10 PRIVATE "$ENV{QNX_TARGET}/armle-v7/lib/crti.o" "$ENV{QNX_TARGET}/armle-v7/lib/crtn.o")
set_target_properties(VietTV10 PROPERTIES PREFIX "" SUFFIX ".so"
    LIBRARY_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/arm")
target_link_libraries(VietTV10 PRIVATE bbcascades QtDeclarative QtScript QtSvg QtSql
    QtXmlPatterns QtGui QtNetwork QtCore bb bbsystem bbdata bbmultimedia curl ssl crypto socket sqlite3 z cpp m bps c)
target_link_options(VietTV10 PRIVATE -Wl,-z,defs -Wl,-e,main -Wl,-soname,VietTV10.so
    -Wl,-init,_init -Wl,-fini,_fini -Wl,-z,now
    "-Wl,-T,${CMAKE_CURRENT_SOURCE_DIR}/cmake/bb10-exidx.ld")
