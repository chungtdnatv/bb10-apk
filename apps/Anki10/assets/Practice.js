function shuffle(rows) {
    var a=rows.slice(0)
    for(var i=a.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1)),t=a[i]
        a[i]=a[j];a[j]=t
    }
    return a
}
function key(s){return s.replace(/\s+/g," ").trim().toLowerCase()}
function matches(input,expected){
    var answer=key(input), lines=expected.split("\n")
    if(!answer)return false
    if(answer===key(expected))return true
    for(var i=0;i<lines.length;i++)if(answer===key(lines[i]))return true
    return false
}
function questions(rows,reverse){
    var pool=[],seen={},conflict={}
    for(var i=0;i<rows.length;i++){
        var prompt=reverse?rows[i].b:rows[i].a, answer=reverse?rows[i].a:rows[i].b
        var id="$"+key(prompt)
        if(seen[id]){
            if(key(seen[id])!==key(answer))conflict[id]=true
            continue
        }
        seen[id]=answer
        pool.push({prompt:prompt,answer:answer})
    }
    var list=[]
    pool=shuffle(pool)
    for(var k=0;k<pool.length&&list.length<10;k++){
        var q=pool[k]
        if(conflict["$"+key(q.prompt)])continue
        var choices=[q.answer],others=shuffle(pool),used={}
        used["$"+key(q.answer)]=true
        for(var j=0;j<others.length&&choices.length<4;j++){
            var value=others[j].answer
            if(!used["$"+key(value)]){used["$"+key(value)]=true;choices.push(value)}
        }
        q.options=shuffle(choices)
        list.push(q)
    }
    return list
}
