    property bool ccMenu: false
    property bool ccOn: false
    property bool ccPaste: false
    property string ccUrl: ""
    property string ccNote: ""
    property int ccTicket: 0
    property int ccOffset: 0
    property variant ccRows: []
    property string ccEpisode: playerController.podcastTitle+"|"+playerController.title+"|"+playerController.episodeLink
    property double ccTime: playerPage.scrubbing ? scrubValue*playerController.durationMs : (typeof playerController.positionMs==="number" ? playerController.positionMs : playerController.progress*playerController.durationMs)
    property string ccLine: ccOn ? Captions.at(ccRows,ccTime-ccOffset) : ""
    onCcEpisodeChanged: {
        ccTicket++;ccRows=[];ccOn=false;ccUrl="";ccNote="";ccOffset=0;ccPaste=false
    }
    function applyCaptions(text) {
        var parsed=Captions.parse(text)
        if(!parsed.length){ccNote="Không có câu hợp lệ. Chọn SRT, VTT hoặc JSON có thời gian, tối đa 2 MB.";return}
        ccRows=parsed;ccOffset=0;ccOn=true;ccMenu=false;ccPaste=false;ccNote="";pasteBox.text=""
    }
    function loadCaptions(url) {
        if(url.indexOf("file:///")!==0&&!ccSource(url,""))return
        var ticket=++ccTicket
        ccNote="Đang đọc phụ đề…"
        try {
            var xhr=new XMLHttpRequest()
            xhr.onreadystatechange=function(){
                if(ticket!==playerPage.ccTicket||xhr.readyState!==4)return
                if((xhr.status===200||xhr.status===0)&&xhr.responseText)playerPage.applyCaptions(xhr.responseText)
                else playerPage.ccNote="Không đọc được. Hãy chọn tệp hoặc dán nội dung phụ đề."
            }
            xhr.open("GET",url,true)
            if(url.indexOf("https:")===0)xhr.setRequestHeader("Accept","text/vtt, application/x-subrip, application/json, */*;q=0.2")
            xhr.send()
        }catch(e){ccNote="Không mở được nguồn phụ đề. Hãy dùng Dán."}
    }
    attachedObjects: [
        FilePicker {
            id: ccPicker
            type: FileType.Other
            mode: FilePickerMode.Picker
            onFileSelected: {
                if(!selectedFiles.length)return
                var path=String(selectedFiles[0]).replace(/^file:\/\//,"")
                if(path.charAt(0)!=="/"||!/[.](srt|vtt|json)$/i.test(path)){
                    playerPage.ccNote="Chọn tệp .srt, .vtt hoặc .json";return
                }
                try{path=decodeURIComponent(path)}catch(e){}
                playerPage.loadCaptions("file://"+encodeURIComponent(path).replace(/%2F/g,"/"))
            }
        }
    ]
