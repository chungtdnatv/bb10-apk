import bb.cascades 1.4
import bb.cascades.pickers 1.0
import bb.multimedia 1.0
import QtQuick 1.0
import "TeamsCore.js" as Teams

Sheet {
    id: sheet
    property bool busy: false
    property bool ready: false
    property bool recording: false
    property string path: ""
    property string note: ""
    property string filename: ""
    function render(s) {
        busy=s.fileBusy;ready=s.fileReady;note=s.fileNote||"";
    }
    function stage(url) {
        Teams.controller().cancelFile();
        var name=teamsNet.stageFile(url);
        filename=name.slice(45);
        if(name)Teams.controller().prepareFile(name);
        else note="Không đọc được tệp. Chọn tệp trong bộ nhớ dùng chung, tối đa 8 MB.";
    }
    function stop(keep) {
        if(!recording)return;
        recording=false;limit.stop();
        recorder.reset();
        if(keep)stage(path);
        teamsNet.discardVoice(path);path="";
    }
    onClosed: { stop(false);Teams.controller().cancelFile();filename=""; }
    Page {
        titleBar: TitleBar {
            title: "Đính kèm"
            dismissAction: ActionItem { title: "Đóng";onTriggered: sheet.close() }
        }
        ScrollView {
            Container {
                leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(2)
                Label { text: "OneDrive · Tối đa 8 MB";textStyle.fontWeight: FontWeight.Bold }
                Label { text: "Tệp có thể vẫn còn trên OneDrive nếu gửi lỗi hoặc đóng khi đang tải.";multiline: true }
                Button { text: "Chọn ảnh";enabled: !sheet.busy&&!sheet.recording;onClicked: photos.open() }
                Button { text: "Chọn tệp";enabled: !sheet.busy&&!sheet.recording;onClicked: files.open() }
                Button {
                    text: sheet.recording?"Dừng và xem người nhận":"Ghi âm tối đa 60 giây"
                    enabled: !sheet.busy
                    onClicked: {
                        if(sheet.recording){sheet.stop(true);return;}
                        Teams.controller().cancelFile();sheet.filename="";
                        sheet.path=teamsNet.recordUrl();
                        if(!sheet.path){sheet.note="Không tạo được tệp ghi âm.";return;}
                        sheet.recording=true;limit.start();recorder.record();
                    }
                }
                Label { text: sheet.filename;textFormat: TextFormat.Plain;multiline: true }
                Label { text: sheet.note;textFormat: TextFormat.Plain;multiline: true }
                Button { text: "Chia sẻ và gửi";enabled: sheet.ready&&!sheet.busy&&!sheet.recording;onClicked: Teams.controller().sendFile() }
            }
        }
    }
    attachedObjects: [
        Timer { id: limit;interval: 60000;onTriggered: sheet.stop(true) },
        AudioRecorder { id: recorder;outputUrl: sheet.path;onError: { sheet.stop(false);sheet.note="Không ghi được âm thanh."; } },
        FilePicker { id: photos;type: FileType.Picture;mode: FilePickerMode.Picker;onFileSelected: sheet.stage(selectedFiles[0]) },
        FilePicker { id: files;type: FileType.Other;mode: FilePickerMode.Picker;onFileSelected: sheet.stage(selectedFiles[0]) }
    ]
}
