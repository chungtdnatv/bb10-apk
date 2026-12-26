#include "CallMedia.hpp"
#include "CallBridge.hpp"
#include "TeamsNative.hpp"
#include "../../../shared/ota/OtaUpdater.hpp"
#include "CrashLog.hpp"
#include <bb/cascades/Application>
#include <bb/cascades/QmlDocument>
#include <bb/cascades/AbstractPane>
#include <bb/cascades/Page>
#include <bb/cascades/Container>
#include <bb/cascades/Label>
#include <QDeclarativeContext>
#include <cstdio>
using namespace bb::cascades;
static void stage(const char *text) {
    FILE *f=fopen("data/teams10_startup.log","a");
    if(f) { fprintf(f,"Teams10 " TEAMS10_BUILD_VERSION ": %s\n",text);fclose(f); }
}
Q_DECL_EXPORT int main(int argc,char **argv) {
    CrashLog::install("Teams10 UI");
    stage("before Application");
    Application app(argc,argv);
    stage("Application created");
    stage("before native bridge");
    TeamsNative native;
    CallBridge calls;
    CallMedia media;
    OtaUpdater ota("Teams10",QString::fromLatin1(TEAMS10_BUILD_VERSION),&app);
    QObject::connect(&ota,SIGNAL(installSubmitted()),&app,SLOT(quit()));
    stage("native bridge ready");
    QmlDocument *document=QmlDocument::create("asset:///main.qml").parent(&app);
    document->setContextProperty("teamsNet",&native);
    document->setContextProperty("teamsCalls",&calls);
    document->setContextProperty("callMedia",&media);
    document->setContextProperty("ota",&ota);
    AbstractPane *root=document->createRootObject<AbstractPane>();
    if(!root) {
        stage("QML creation failed");
        Page *page=new Page;Container *box=new Container;Label *label=new Label;
        label->setText("Teams10: cannot load interface. See data/teams10_startup.log.");
        label->setMultiline(true);box->add(label);page->setContent(box);root=page;
    } else stage("QML root created");
    app.setScene(root);stage("scene ready");
    return Application::exec();
}
