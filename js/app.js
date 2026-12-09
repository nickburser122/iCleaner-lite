const report=document.getElementById('report');
const stage=document.getElementById('stage');
const idleState=document.getElementById('idleState');
const busyState=document.getElementById('busyState');
const successState=document.getElementById('successState');
const stamp=document.getElementById('stamp');
const doneTitle=document.getElementById('doneTitle');
const againLine=document.getElementById('againLine');
const toast=document.getElementById('toast');
const toastText=document.getElementById('toastText');
const announcer=document.getElementById('announcer');
const copyFallback=document.getElementById('copyFallback');
const apple=/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent);
let toastTimer=null;
let operation=0;
let pendingCopy=null;
let processing=false;
if(apple){
document.getElementById('primaryKey').textContent='⌘';
document.getElementById('shortcutAgain').textContent='⌘ V';
}
const themeGroup=document.getElementById('themeGroup');
const themeButtons=themeGroup.querySelectorAll('button');
const themeColor=document.querySelector('meta[name="theme-color"]');
const THEME_KEY='icleaner-theme';
const THEME_MODES=['auto','light','dark'];
const THEME_SWATCH={light:'#E8ECE0',dark:'#161A15'};
let themeMode='auto';
try{themeMode=localStorage.getItem(THEME_KEY)||'auto'}catch{ }
function resolvedTheme(mode){
return mode==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;
}
function applyTheme(mode){
const resolved=resolvedTheme(mode);
document.documentElement.setAttribute('data-theme',resolved);
if(themeColor)themeColor.setAttribute('content',THEME_SWATCH[resolved]);
for(let i=0;i<themeButtons.length;i++){
const active=themeButtons[i].dataset.mode===mode;
themeButtons[i].setAttribute('aria-checked',active?'true':'false');
themeButtons[i].tabIndex=active?0:-1;
}
}
function setTheme(mode,focus){
themeMode=mode;
try{localStorage.setItem(THEME_KEY,mode)}catch{ }
applyTheme(mode);
announcer.textContent=mode==='auto'?'Theme follows your system, currently '+resolvedTheme(mode)+'.':'Theme set to '+mode+'.';
if(focus)themeGroup.querySelector('[data-mode="'+mode+'"]').focus();
}
for(let i=0;i<themeButtons.length;i++){
themeButtons[i].addEventListener('click',function(){if(themeMode!==this.dataset.mode)setTheme(this.dataset.mode)});
}
themeGroup.addEventListener('keydown',function(e){
const idx=THEME_MODES.indexOf(themeMode);
if(e.key==='ArrowRight'||e.key==='ArrowDown'){
e.preventDefault();
setTheme(THEME_MODES[(idx+1)%THEME_MODES.length],true);
}else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){
e.preventDefault();
setTheme(THEME_MODES[(idx+2)%THEME_MODES.length],true);
}
});
const schemeMedia=matchMedia('(prefers-color-scheme: dark)');
if(schemeMedia.addEventListener)schemeMedia.addEventListener('change',function(){if(themeMode==='auto')applyTheme('auto')});
applyTheme(themeMode);
function showState(name){
idleState.hidden=name!=='idle';
busyState.hidden=name!=='busy';
successState.hidden=name!=='success';
stage.classList.toggle('is-done',name==='success'&&!pendingCopy);
stage.classList.toggle('needs-copy',name==='success'&&!!pendingCopy);
}
function showToast(message){
clearTimeout(toastTimer);
toastText.textContent=message;
toast.hidden=false;
toastTimer=setTimeout(()=>{toast.hidden=true},5000);
}
function legacyCopy(text){
const field=document.createElement('textarea');
field.value=text;
field.setAttribute('readonly','');
field.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
document.body.appendChild(field);
field.focus();
field.select();
field.setSelectionRange(0,field.value.length);
let copied=false;
try{copied=document.execCommand('copy')}catch{copied=false}
field.remove();
report.focus({preventScroll:true});
if(!copied)throw new Error('copy');
}
async function copyText(text){
if(navigator.clipboard&&navigator.clipboard.writeText){
try{await navigator.clipboard.writeText(text);return}catch{}
}
legacyCopy(text);
}
function showCopied(result){
pendingCopy=null;
report.value='';
report.readOnly=false;
copyFallback.hidden=true;
againLine.hidden=false;
stamp.hidden=false;
doneTitle.hidden=true;
stamp.textContent=result.rows+(result.rows===1?' row':' rows')+' copied';
showState('success');
announcer.textContent=result.rows+(result.rows===1?' row':' rows')+' cleaned and copied to your clipboard. Paste another report when ready.';
report.focus({preventScroll:true});
}
async function processReport(text){
const current=++operation;
processing=true;
pendingCopy=null;
copyFallback.hidden=true;
toast.hidden=true;
report.readOnly=true;
showState('busy');
try{
const result=Cleaner.clean(text);
await copyText(result.text);
if(current!==operation)return;
processing=false;
showCopied(result);
}catch(error){
if(current!==operation)return;
processing=false;
report.readOnly=false;
if(error&&error.message==='copy'){
try{
const result=Cleaner.clean(text);
pendingCopy=result;
stamp.hidden=true;
doneTitle.hidden=false;
againLine.hidden=true;
copyFallback.hidden=false;
showState('success');
announcer.textContent='Your report is cleaned. Activate Copy result to finish.';
copyFallback.focus({preventScroll:true});
}catch(cleanError){
pendingCopy=null;
showState('idle');
showToast(cleanError.message);
announcer.textContent=cleanError.message;
}
}else{
showState('idle');
showToast(error.message||'That report could not be cleaned. Please try another paste.');
announcer.textContent=error.message||'That report could not be cleaned.';
}
report.focus({preventScroll:true});
}
}
document.addEventListener('paste',event=>{
const text=event.clipboardData?event.clipboardData.getData('text/plain'):'';
event.preventDefault();
if(processing)return;
if(!text.trim()){showToast('Copy a claims report, then paste it here.');return}
processReport(text);
});
report.addEventListener('beforeinput',event=>{
if(event.inputType&&event.inputType!=='insertFromPaste')event.preventDefault();
});
report.addEventListener('drop',event=>event.preventDefault());
copyFallback.addEventListener('click',async()=>{
if(!pendingCopy)return;
copyFallback.disabled=true;
try{
await copyText(pendingCopy.text);
processing=false;
showCopied(pendingCopy);
}catch{
showToast('Copy is still blocked. Check this site’s clipboard permission and try again.');
}finally{
copyFallback.disabled=false;
}
});
window.addEventListener('pageshow',()=>{
if(matchMedia('(pointer:fine)').matches)report.focus({preventScroll:true});
});
