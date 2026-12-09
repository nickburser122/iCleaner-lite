const Cleaner=(()=>{
const DELIMS=[{d:'\t',label:'Tab'},{d:',',label:'Comma'},{d:';',label:'Semicolon'},{d:'|',label:'Pipe'},{d:'ws',label:'2+ spaces'}];
const RE_INT=/^-?\d{1,9}$/,RE_NUM=/^-?\d{1,15}(\.\d+)?$/,RE_DIG=/^\d+$/;
const RE_DUR=/^(\d+(?:[.,]\d+)?)\s*([A-Za-z\u0600-\u06ff]{2,12})\.?$/;
const DUR_UNIT=/^(day|days|week|weeks|month|months|year|years|cycle|cycles|session|sessions|dose|doses|hour|hours|minute|minutes|min|mins|vial|vials|box|boxes)$/i;
const STATUS_AR={pending:'قيد الانتظار',approved:'موافقة',protocol:'يتم اتباع البروتوكول',rejected:'رفض'};
const STATUS_EN={pending:'Pending',approved:'Approved',protocol:'Follow ST Protocol',rejected:'Rejected'};
const STATUS_HEADER=/^(?:(?:claim|approval|authorization|authorisation|decision) status|claim (?:approval|decision)|approval|status)$/i;
const STATUS_LEAD='(?:(?:has been|have been|had been|was|were|is|are|been|got|now|already|fully|finally|final|totally|completely|automatically|auto|system|manually|medically|clinically|technically|administratively) )*';
const STATUS_OK_RE=new RegExp('^(?:'+STATUS_LEAD+'(?:approved|approve|approval(?: (?:granted|confirmed|given|issued|received|obtained))?|accepted|acceptance|accept|authorized|authorised|granted|cleared|passed|allowed)|موافق عليها|موافق عليه|موافقة|موافق|تمت الموافقة|تم الموافقة|تم القبول|تم الاعتماد|مقبولة|مقبول|معتمدة|معتمد|مصرح به|مصرح)(?: (.+))?$');
const STATUS_NO_RE=new RegExp('^(?:'+STATUS_LEAD+'(?:rejected|rejection|reject|denied|denial|deny|declined|decline|refused|refusal|refuse|disapproved|disapproval|disapprove|unapproved|disallowed|unauthorized|unauthorised|turned down|not (?:approved|accepted|authorized|authorised|granted|allowed|covered|cleared|passed)|non ?(?:approved|covered)|no approval|approval (?:denied|rejected|declined|refused|withheld))|تم رفض|تم الرفض|مرفوضة|مرفوض|رفض|غير موافق عليها|غير موافق عليه|غير موافق|غير مقبولة|غير مقبول|غير معتمدة|غير معتمد)(?: (.+))?$');
const STATUS_OK_TAIL=/^(?:(?:by|from|via|per|on|at|dated?|as of) .+|\d[\d ]*)$/;
const STATUS_REASON=/^(?:due to|because|reason)\b/;
const STATUS_OPEN=/\b(?:pending|review\w*|appeal\w*|reopen\w*|overturn\w*|revers\w*|resubmi\w*|protocol|awaiting|waiting|hold|yet|then|later|but)\b/;
const STATUS_FLIP_OK=/\b(?:reject\w*|denied|denial|declin\w*|refus\w*|condition\w*|partial\w*|except\w*|subject|limited|only)\b/;
const STATUS_FLIP_NO=/\b(?:approved|accepted|granted|authori[sz]ed)\b/;
const STATUS_NEG=/\b(?:not|non|never|un) ?(?:approved|accepted|granted|authori[sz]ed)\b/g;
const STATUS_SPLIT=/[\/|,;،؛\n\r]+|\s[-–—]\s|\s(?:and|or|&|و)\s/i;
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const statusCache=new Map();
const median=values=>{if(!values.length)return 0;const sorted=values.slice().sort((a,b)=>a-b),mid=sorted.length>>1;return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2};
const modal=values=>{const counts=new Map();let value=0,count=0;for(const item of values){const next=(counts.get(item)||0)+1;counts.set(item,next);if(next>count||(next===count&&item>value)){count=next;value=item}}return{value,count}};
const labelKey=value=>String(value||'').normalize('NFKC').trim().replace(/[\s_–—-]+/g,' ');
const durVal=value=>{const match=String(value).match(RE_DUR);return match&&DUR_UNIT.test(match[2])?{n:parseFloat(match[1].replace(',','.')),unit:match[2]}:null};
function splitRecords(text,delimiter){
const source=String(text||'');
if(delimiter==='ws')return source.split(/\r?\n/).map(line=>line.replace(/\u00A0/g,' ').trim()).filter(Boolean).map(line=>line.split(/ {2,}/).map(cell=>cell.trim()));
const records=[];let row=[],cell='',quoted=false;
for(let i=0;i<source.length;i++){
const char=source[i];
if(quoted){if(char==='"'){if(source[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=char;continue}
if(char==='"'&&cell===''){quoted=true;continue}
if(char===delimiter){row.push(cell);cell='';continue}
if(char==='\n'){row.push(cell);records.push(row);row=[];cell='';continue}
if(char==='\r')continue;
cell+=char;
}
if(cell!==''||row.length){row.push(cell);records.push(row)}
return records.map(record=>record.map(value=>value.replace(/\u00A0/g,' ').trim())).filter(record=>record.some(value=>value!==''));
}
function sniff(text){
let best=null;
for(const candidate of DELIMS){
const records=splitRecords(text,candidate.d);
if(records.length<2)continue;
const counts=records.map(record=>record.length),mode=modal(counts);
if(mode.value<2)continue;
const consistency=mode.count/counts.length;
const score=consistency*Math.min(mode.value,20)*Math.log2(mode.count+1)*(candidate.d==='ws'?.85:1);
if(!best||score>best.score)best={d:candidate.d,score};
}
return best||{d:'\t',score:0};
}
function isolate(records){
if(!records.length)return{runs:[],headerIdx:-1};
const counts=records.map(record=>record.length),mode=modal(counts).value,min=Math.max(2,Math.ceil(mode*.6)),runs=[];
let start=-1;
for(let i=0;i<=records.length;i++){
const valid=i<records.length&&counts[i]>=min;
if(valid){if(start<0)start=i}else if(start>=0){runs.push({start,end:i-1,len:i-start});start=-1}
}
if(!runs.length)return{runs:[],headerIdx:-1};
const main=runs.reduce((a,b)=>b.len>a.len?b:a),data=runs.filter(run=>run.len>=3||run===main);
let headerIdx=-1;
for(let i=data[0].start-1;i>=Math.max(0,data[0].start-5);i--)if(counts[i]===mode){headerIdx=i;break}
return{runs:data,headerIdx};
}
function dateParts(value){
let match=String(value).match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
if(match)return{iso:true};
match=String(value).match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
if(match)return{iso:false};
match=String(value).match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
return match?{iso:false}:null;
}
function inferType(values,total){
const nonEmpty=values.filter(value=>value!==''),sample=nonEmpty.length>500?nonEmpty.slice(0,500):nonEmpty;
if(!sample.length)return{type:'text'};
if(sample.every(value=>RE_DIG.test(value)))return{type:sample.some(value=>value.length>9||/^0\d/.test(value))?'code':'int'};
if(sample.every(value=>RE_NUM.test(value)))return{type:'number'};
if(sample.filter(durVal).length/sample.length>=.8)return{type:'duration'};
if(sample.filter(dateParts).length/sample.length>=.8)return{type:'date'};
const unique=new Set(sample.map(value=>value.toLowerCase()));
if(sample.length>=4&&unique.size<=12&&unique.size<=Math.max(2,sample.length*.5)&&(total>=20||unique.size<=8))return{type:'enum',enumValues:[...new Set(sample)]};
if(median(sample.map(value=>value.length))>40)return{type:'longtext'};
return{type:'text'};
}
function conforms(value,type){
if(value==='')return true;
switch(type.type){
case'int':return RE_INT.test(value);
case'number':return RE_NUM.test(value);
case'code':return RE_DIG.test(value);
case'date':return!!dateParts(value);
case'duration':return!!durVal(value);
case'enum':return(type.enumValues||[]).some(item=>item.toLowerCase()===value.toLowerCase());
default:return true;
}
}
function detectHeader(block){
if(block.length<2)return false;
const body=block.slice(1,Math.min(block.length,400)),count=Math.max(...block.map(row=>row.length)),types=[];
for(let column=0;column<count;column++)types.push(inferType(body.map(row=>row[column]||''),body.length));
let typed=0,conforming=0;
for(let column=0;column<count;column++){
const type=types[column];
if(type.type==='text'||type.type==='longtext')continue;
typed++;
if(conforms(block[0][column]||'',type))conforming++;
}
if(typed>=2)return conforming/typed<.6;
let shorter=0;
for(let column=0;column<count;column++){
const headerLength=(block[0][column]||'').length,bodyMedian=median(body.map(row=>(row[column]||'').length).filter(Boolean));
if(bodyMedian>0&&headerLength>0&&headerLength<bodyMedian*.6)shorter++;
}
return shorter>=Math.ceil(count*.4);
}
function buildSchema(block,hasHeader){
const body=hasHeader?block.slice(1):block,count=modal(block.map(row=>row.length)).value||Math.max(...block.map(row=>row.length),1),columns=[];
for(let index=0;index<count;index++){
const values=body.map(row=>row[index]||''),type=inferType(values,body.length),label=(hasHeader&&(block[0][index]||'').trim())||'Column '+(index+1);
columns.push({index,label,type:type.type,median:median(values.filter(Boolean).map(value=>value.length))||5});
}
return columns;
}
function prepRows(body,columns){
const count=columns.length;
let sink=-1,longest=-1;
columns.forEach((column,index)=>{if(column.type==='longtext'&&column.median>longest){longest=column.median;sink=index}});
if(sink<0)columns.forEach((column,index)=>{if(column.type==='text'&&column.median>longest){longest=column.median;sink=index}});
if(sink<0)sink=count-1;
return body.map(record=>{
let cells;
if(record.length>count){
const tail=count-sink-1;
cells=record.slice(0,sink);
cells.push(record.slice(sink,tail>0?record.length-tail:record.length).filter(value=>value!=='').join(' '));
if(tail>0)cells=cells.concat(record.slice(record.length-tail));
while(cells.length<count)cells.push('');
}else{
cells=record.slice();
while(cells.length<count)cells.push('');
}
return cells;
});
}
function statusColumn(columns){
return columns.find(column=>/^claim (?:status|approval|decision)$/i.test(labelKey(column.label)))||columns.find(column=>/^status$/i.test(labelKey(column.label)))||columns.find(column=>STATUS_HEADER.test(labelKey(column.label)));
}
function okStatus(value){const match=STATUS_OK_RE.exec(value);return!!match&&(!match[1]||(STATUS_OK_TAIL.test(match[1])&&!STATUS_OPEN.test(match[1])&&!STATUS_FLIP_OK.test(match[1])))}
function noStatus(value){const match=STATUS_NO_RE.exec(value);return!!match&&(!match[1]||STATUS_REASON.test(match[1])||(!STATUS_OPEN.test(match[1])&&!STATUS_FLIP_NO.test(match[1].replace(STATUS_NEG,''))))}
function statusOf(text){
const value=String(text).normalize('NFKC').toLowerCase().replace(/[\u0640\u064b-\u065f]/g,'').replace(/s\s*\.\s*t\b/g,'st').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/^(?:(?:claim|request|authorization|approval) )?(?:status|decision)\s+|^(?:this |the )?(?:claim|request|case)\s+(?!(?:approval|decision) pending\b)(?:(?:has been|was|is)\s+)?|^(?:currently|still)\s+/,'').replace(/\s+(?:status|claim)$/,'');
if(/^(?:pending(?: (?:approval|review|decision|authorization|response|confirmation))?|(?:approval|decision|review) pending|(?:under|in) (?:(?:clinical|medical|manual) )?review|awaiting (?:approval|review|decision|authorization|response|confirmation|processing)|waiting(?: for (?:approval|review|decision|authorization|response|confirmation|processing))?|on hold (?:pending|for) (?:approval|review|decision)|not yet approved|in (?:the )?queue|queued for (?:review|approval)|قيد الانتظار|بانتظار (?:الموافقة|المراجعة|القرار)|في الانتظار|معلق|معلقة)$/.test(value))return'pending';
if(okStatus(value)||/^(?:موافقة|موافق عليه|تمت الموافقة|معتمد)$/.test(value))return'approved';
if(/^(?:(?:follow(?:ing)?|apply|use|adhere to|please follow|must follow|continue (?:with|following)|proceed (?:with|according to)) (?:the )?(?:st|step therapy) protocol|(?:st|step therapy) protocol(?: (?:to be followed|required|applies|must be followed))|(?:follow|apply|use) protocol (?:st|step therapy)|يتم اتباع البروتوكول|اتبع البروتوكول|اتباع البروتوكول)$/.test(value))return'protocol';
if(noStatus(value)||/^(?:رفض|مرفوض|تم الرفض|غير موافق عليه)$/.test(value))return'rejected';
return'';
}
function statusKind(raw){
const key=String(raw??'');
if(statusCache.has(key))return statusCache.get(key);
let kind=statusOf(key);
if(!kind){
const parts=key.split(STATUS_SPLIT).filter(part=>part&&part.trim());
if(parts.length>1){const kinds=new Set(parts.map(statusOf));if(kinds.size===1)kind=[...kinds][0]}
}
if(statusCache.size>=5000)statusCache.clear();
statusCache.set(key,kind);
return kind;
}
const shownKind=raw=>statusKind(raw)==='protocol'?'rejected':statusKind(raw);
const statusLabel=raw=>STATUS_AR[shownKind(raw)]||raw;
const cleanCell=value=>String(value??'').replace(/[\t\n\r]+/g,' ').trim();
function cleanReport(text){
if(!String(text||'').trim())throw new Error('Paste a claims report to get started.');
const delimiter=sniff(text).d,records=splitRecords(text,delimiter),isolated=isolate(records);
if(!isolated.runs.length)throw new Error('No report found. Paste at least two rows with matching columns.');
const dataRows=[];
for(const run of isolated.runs)for(let i=run.start;i<=run.end;i++)dataRows.push(records[i]);
const headerRow=isolated.headerIdx>=0?records[isolated.headerIdx]:null,block=headerRow?[headerRow,...dataRows]:dataRows,hasHeader=detectHeader(block),columns=buildSchema(block,hasHeader),body=hasHeader?block.slice(1):block,rows=prepRows(body,columns),status=statusColumn(columns);
const nationalId=columns.find(column=>/^(?:national id(?: number)?|national identification(?: number)?|nid)$/i.test(labelKey(column.label)));
const plainId=columns.find(column=>/^(?:id(?: number)?|patient id|member id)$/i.test(labelKey(column.label)));
const claimId=columns.find(column=>/^claim (?:id|number|no\.?)$/i.test(labelKey(column.label)));
const patient=columns.find(column=>/patient|name/i.test(column.label));
const id=nationalId||plainId||claimId;
let selected=id&&status&&id.index!==status.index?[id.index,status.index]:null;
if(!selected&&nationalId&&patient&&status&&claimId)selected=[nationalId.index,patient.index,status.index,claimId.index];
if(!selected)selected=columns.map(column=>column.index);
let view=rows.map((cells,index)=>({cells,index}));
if(status)view=view.filter(row=>statusKind(row.cells[status.index]||'')!=='pending');
if(status)view.sort((a,b)=>{
const aValue=STATUS_EN[shownKind(a.cells[status.index]||'')]||String(a.cells[status.index]||'').trim(),bValue=STATUS_EN[shownKind(b.cells[status.index]||'')]||String(b.cells[status.index]||'').trim();
const aEmpty=aValue==='',bEmpty=bValue==='';
if(aEmpty||bEmpty)return aEmpty&&bEmpty?a.index-b.index:aEmpty?1:-1;
return collator.compare(aValue,bValue)||a.index-b.index;
});
if(!view.length)throw new Error('No rows to copy after Pending rows were removed.');
const lines=view.map(row=>selected.map(index=>cleanCell(status&&index===status.index?statusLabel(row.cells[index]||''):row.cells[index]||'')).join('\t'));
return{text:lines.join('\n'),rows:view.length,columns:selected.length,removed:rows.length-view.length};
}
return{clean:cleanReport};
})();
