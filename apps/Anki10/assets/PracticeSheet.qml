import bb.cascades 1.4
import "Practice.js" as Quiz

Sheet {
    id: sheet
    property string deckName: ""
    property variant pool: []
    property variant batch: []
    property variant misses: []
    property int position: 0
    property bool typing: false
    property bool checkedAnswer: false
    property bool correct: false
    property bool inRound: false
    property string notice: ""
    property variant current: position<batch.length ? batch[position] : null
    function setup(name,rows){
        deckName=name;pool=rows;inRound=false;notice="";batch=[];reverse.checked=false;open()
    }
    function start(write){
        var questions=Quiz.questions(pool,reverse.checked)
        if(!questions.length){notice="Có nhiều đáp án cho cùng câu hỏi. Hãy đổi chiều thẻ.";return}
        if(!write && questions[0].options.length<2){notice="Cần ít nhất hai đáp án khác nhau. Hãy chọn Gõ đáp án.";return}
        typing=write;run(questions)
    }
    function run(rows){
        batch=rows;misses=[];position=0;inRound=true;resetAnswer()
    }
    function resetAnswer(){
        checkedAnswer=false;answer.text="";notice=""
        scroll.scrollToPoint(0,0,ScrollAnimation.None)
    }
    function submit(value){
        if(!current||checkedAnswer)return
        correct=typing?Quiz.matches(value,current.answer):value===current.answer
        if(!correct)misses=misses.concat([current])
        checkedAnswer=true
    }
    Page {
        titleBar: TitleBar {
            title: "Luyện tập"
            dismissAction: ActionItem { title: "Đóng";onTriggered: sheet.close() }
        }
        ScrollView {
            id: scroll
            Container {
                horizontalAlignment: HorizontalAlignment.Fill
                leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(2);bottomPadding: ui.du(2)
                Label { text: sheet.deckName;textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#74ecd2");fontWeight: FontWeight.Bold } }
                Container {
                    visible: !sheet.inRound
                    horizontalAlignment: HorizontalAlignment.Fill
                    Label { text: "Tối đa 10 câu ngẫu nhiên. Bạn có thể làm lại riêng câu sai.";multiline: true }
                    CheckBox { id: reverse;text: "Đảo chiều · hỏi mặt sau" }
                    Button { text: "Trắc nghiệm";horizontalAlignment: HorizontalAlignment.Fill;onClicked: sheet.start(false) }
                    Button { text: "Gõ đáp án";horizontalAlignment: HorizontalAlignment.Fill;onClicked: sheet.start(true) }
                    Label { visible: sheet.notice.length>0;text: sheet.notice;multiline: true }
                }
                Container {
                    visible: sheet.inRound && !!sheet.current
                    horizontalAlignment: HorizontalAlignment.Fill
                    Label { text: "CÂU "+(sheet.position+1)+" / "+sheet.batch.length;textStyle.fontSize: FontSize.Small }
                    Label { text: sheet.current?sheet.current.prompt:"";textFormat: TextFormat.Plain;multiline: true;textStyle { fontSize: FontSize.XLarge;fontWeight: FontWeight.Bold } }
                    Container {
                        visible: !sheet.checkedAnswer && sheet.typing
                        horizontalAlignment: HorizontalAlignment.Fill
                        TextField { id: answer;hintText: "Nhập một dòng đáp án" }
                        Button { text: "Kiểm tra";enabled: answer.text.trim().length>0;onClicked: sheet.submit(answer.text) }
                    }
                    Container {
                        visible: !sheet.checkedAnswer && !sheet.typing
                        horizontalAlignment: HorizontalAlignment.Fill
                        ChoiceRow { caption: sheet.current?(sheet.current.options[0]||""):"";onChosen: sheet.submit(caption) }
                        ChoiceRow { caption: sheet.current?(sheet.current.options[1]||""):"";onChosen: sheet.submit(caption) }
                        ChoiceRow { caption: sheet.current?(sheet.current.options[2]||""):"";onChosen: sheet.submit(caption) }
                        ChoiceRow { caption: sheet.current?(sheet.current.options[3]||""):"";onChosen: sheet.submit(caption) }
                    }
                    Button { visible: !sheet.checkedAnswer;text: "Chưa nhớ";onClicked: sheet.submit("") }
                    Container {
                        visible: sheet.checkedAnswer
                        horizontalAlignment: HorizontalAlignment.Fill
                        Label { text: sheet.correct?"Chính xác":"Cần ôn lại";textStyle.color: sheet.correct?Color.create("#74ecd2"):Color.create("#ffad91") }
                        Label { visible: sheet.typing && answer.text.length>0;text: "Bạn gõ: "+answer.text;textFormat: TextFormat.Plain;multiline: true }
                        Label { text: sheet.current?sheet.current.answer:"";textFormat: TextFormat.Plain;multiline: true }
                        Button {
                            text: sheet.position+1===sheet.batch.length?"Xem kết quả":"Câu tiếp theo"
                            onClicked: {sheet.position++;sheet.resetAnswer();}
                        }
                    }
                }
                Container {
                    visible: sheet.inRound && !sheet.current
                    Label { text: "Đúng "+(sheet.batch.length-sheet.misses.length)+" / "+sheet.batch.length+" câu";textStyle.fontSize: FontSize.XLarge }
                    Button { visible: sheet.misses.length>0;text: "Làm lại "+sheet.misses.length+" câu sai";onClicked: sheet.run(Quiz.shuffle(sheet.misses)) }
                    Button { text: "Đổi cách luyện";onClicked: sheet.inRound=false }
                    Button { text: "Chọn bộ khác";onClicked: sheet.close() }
                }
            }
        }
    }
}
