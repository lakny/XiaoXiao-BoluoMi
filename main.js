const {app,BrowserWindow,Tray,Menu,screen,ipcMain,shell,dialog}=require('electron');
const path=require('path'), fs=require('fs');
const {spawn}=require('child_process');
const readline=require('readline');
const prefs=path.join(__dirname,'settings.json');
let win,tray,child,clock,gesture,mask=0,last='',ready=false,quitting=false;
let settings={};
try {settings=JSON.parse(fs.readFileSync(prefs,'utf8'));} catch {}
const {Notification}=require('electron');
const {randomUUID}=require('crypto');
app.setName('小小菠萝蜜');
let panel, reminderTimer;
const acts=[
 ['nuzzle','互蹭','小小靠近菠萝蜜，两只轻轻蹭脸'],
 ['yawn','哈欠传染','菠萝蜜先打哈欠，小小跟着犯困'],
 ['blanket','睡梦拍头','菠萝蜜挨着小小睡，尾巴轻拍他的脑袋',1],
 ['steal','抢键盘','小小偷按键，菠萝蜜越甩越快，最后拍爪哈气',1],
 ['roll','四脚朝天','翻身露肚皮，两条后腿交替乱蹬'],
 ['kick','抱住光标踢腿','持续晃动后翻身抱住光标'],
 ['spar','双猫扭打','坐在原地，轮流出爪',1],
 ['head','拍脑袋','菠萝蜜把睡着的小小轻轻拍几下',1],
 ['tail','拍尾巴','小小趁菠萝蜜醒着时拍尾巴',1],
 ['poke','捅屁股','小小悄悄挪近，伸爪戳一下',1],
 ['wave','招财猫','待机时随机举爪招手'],
 ['blink','互相眨眼','两只猫对视，轮流慢慢眨眼'],
 ['nod','歪头回应','两只猫轮流歪头'],
 ['watch','偷偷观察','停下打字时，菠萝蜜看向小小'],
 ['rubA','摸摸菠萝蜜','摸头或身体，慢慢眯眼、摇尾巴、冒爱心'],
 ['rubK','摸摸小小','摸头或身体，小小眯眼、冒爱心'],
 ['lure','逗猫棒','晃动时双爪追光标、后脚按鼠标'],
 ['grabA','菠萝蜜抓光标','靠近菠萝蜜时伸爪'],
 ['grabK','小小抓光标','靠近小小时伸爪'],
 ['wakeA','菠萝蜜起床气','被吵醒时皱眉约两秒，默认关闭',1],
 ['wakeK','小小起床气','被鼠标吵醒时短暂皱眉，摸他就消气',1],
 ['madK','小小生气','连续逗 3 秒生气，6 秒后追咬',1],
 ['madA','菠萝蜜生气','连续打字、逗弄或被抢键盘时生气',1]
];
const allowed=(cfg,id)=>(cfg.actions?.[id]??(id!=='wakeA'))&&!(cfg.gentle&&acts.some(a=>a[0]===id&&a[3]));

const binds={rubA:'left',grabA:'hover',rubK:'left',grabK:'hover',lure:'dragLeft',kick:'longLeft'};
const gestures={hover:'光标移入',left:'按住左键',middle:'按住中键',dragLeft:'按住左键晃动',dragMid:'按住中键晃动',dragFree:'直接晃动光标',longLeft:'按住左键晃动 2 秒',longMid:'按住中键晃动 2 秒',longFree:'直接晃动光标 2 秒'};
const choices=id=>id==='kick'?['longLeft','longMid','longFree']:id==='lure'?['dragLeft','dragMid','dragFree']:['left','hover','middle'];
const binding=(cfg,id)=>cfg.bindings?.[id]||binds[id];
const collision=(cfg,id,v)=>Object.keys(binds).find(k=>k!==id&&k.slice(-1)===id.slice(-1)&&allowed(cfg,k)&&binding(cfg,k)===v);
const strikes={head:'小小',blanket:'小小',poke:'菠萝蜜',tail:'菠萝蜜'};
const timing={nuzzle:[45,5],yawn:[30,4.3],blanket:[60,6.1],steal:[45,4.6],roll:[60,3.7],spar:[60,2.45],head:[30,3.81],tail:[30,4.35],poke:[50,3.27],wave:[25,2.2],blink:[20,2.4],nod:[20,2.4],watch:[20,2.4]};
const param=(cfg,id,field)=>cfg.timers?.[id]?.[field]??timing[id][field==='gap'?0:1];
const defaults={bindings:{},gentle:false,chance:70,timers:{},actions:{},social:true,interval:30,idle:5,anger:25,fullscreen:true,plain:false,locked:false,opacity:100,events:[]};
settings={...defaults,...settings};
function slot36(n){return n===43?0:n>=38?1:Math.floor((n-1)/10)}
settings.layers=[0,1].map(i=>[0,1,2,3].map(j=>{
 const id=settings.layers?.[i]?.[j]??settings.wear?.[i];
 return Number.isInteger(id)&&id>0&&id<=43&&slot36(id)===j?id:0;
}));
settings.actions={wakeA:false,...settings.actions};
if(settings.actions.wakeK===undefined&&settings.actions.madK===false)settings.actions.wakeK=false;
const actions=['cake','heart','gift','water','sign'];
function validEvent(e){
 if(e?.repeat==='duration')return typeof e.title==='string'&&!!e.title.trim()&&e.title.length<=32&&actions.includes(e.action)&&Number.isInteger(e.minutes)&&e.minutes>=1&&e.minutes<=1440;
 if(!e || typeof e.title!=='string'||!e.title.trim()||e.title.length>32||
    !actions.includes(e.action)||!['annual','daily','weekdays','once'].includes(e.repeat)||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))return false;
 if(e.repeat==='daily'||e.repeat==='weekdays')return true;
 if(!/^\d{4}-\d\d-\d\d$/.test(e.date))return false;
 const date=new Date(e.date+'T12:00:00Z');
 return Number.isFinite(+date)&&date.toISOString().slice(0,10)===e.date;
}
function localDate(d){
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-');
}
function dueNow(e,d){
 if(!e.enabled||!validEvent(e)||e.repeat==='duration')return false;
 const day=localDate(d);
 if(e.last===day||e.time!==d.toTimeString().slice(0,5))return false;
 if(e.repeat==='once')return day===e.date;
 if(e.repeat==='annual')return day.slice(5)===e.date.slice(5);
 return e.repeat==='daily'||(d.getDay()>0&&d.getDay()<6);
}
function syncPanel(){
 if(panel&&!panel.isDestroyed())panel.webContents.send('state','settings',{...settings,...win.getBounds(),startup:fs.existsSync(startupLink())});
}
// Listen only while a visible-time reminder is configured.
let displayWorker=null,displayOn=true,lockedScreen=false,suspended=false,monitorFailed=false;
function watchDisplay(){
 if(typeof process==='undefined'||process.platform!=='win32')return;
 const needed=settings.events.some(e=>e.enabled&&(e.repeat==='duration'||e.action==='water'))||waterQueue.length;
 if(!needed){if(displayWorker){displayWorker.kill();displayWorker=null;}displayOn=true;return;}
 if(displayWorker||monitorFailed)return;
 const code=`Add-Type -ReferencedAssemblies System.dll,System.Windows.Forms.dll -TypeDefinition @'
using System;
using System.Windows.Forms;
using System.Runtime.InteropServices;
public class DisplayWatcher:NativeWindow {
 [DllImport("user32.dll",SetLastError=true)] static extern IntPtr RegisterPowerSettingNotification(IntPtr hwnd,ref Guid guid,uint flags);
 static Guid display=new Guid("6FE69556-704A-47A0-8F24-C28D936FDA47");
 public DisplayWatcher(){
  CreateHandle(new CreateParams());
  if(RegisterPowerSettingNotification(Handle,ref display,0)==IntPtr.Zero)throw new Exception();
 }
 protected override void WndProc(ref Message m){
  if(m.Msg==0x218 && m.WParam.ToInt64()==0x8013 && Marshal.ReadInt32(m.LParam,16)==4 && (Guid)Marshal.PtrToStructure(m.LParam,typeof(Guid))==display){
    Console.WriteLine(Marshal.ReadInt32(m.LParam,20));Console.Out.Flush();
  }
  base.WndProc(ref m);
 }
 public static void Run(int pid){
  var parent=System.Diagnostics.Process.GetProcessById(pid);
  var watcher=new DisplayWatcher();
  var timer=new Timer();timer.Interval=3000;timer.Tick+=(a,b)=>{if(parent.HasExited)Application.ExitThread();};
  timer.Start();Application.Run();GC.KeepAlive(watcher);
 }
}
'@
[DisplayWatcher]::Run(${process.pid})`;
 const worker=displayWorker=spawn(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',code],{windowsHide:true,stdio:['ignore','pipe','ignore']});
 readline.createInterface({input:worker.stdout}).on('line',v=>{if(worker===displayWorker&&/^[012]$/.test(v)){displayOn=v!=='0';tickReminders();}});
 worker.on('error',()=>{});
 worker.once('close',()=>{if(worker!==displayWorker||quitting)return;displayWorker=null;monitorFailed=true;displayOn=true;
   if(panel)panel.webContents.send('state','error','无法读取显示器电源状态，计时仍会在锁屏、休眠、全屏或隐藏时暂停。');});
}
function powerEvents(){
 const pm=require('electron').powerMonitor;
 for(const ev of ['lock-screen','unlock-screen','suspend','resume'])pm.on(ev,()=>{
   if(ev.endsWith('screen'))lockedScreen=ev==='lock-screen';else suspended=ev==='suspend';
   tickReminders();
 });
 watchDisplay();
}
let lastTick=0,wasActive=false,checkpoint=0,waterQueue=[],waterKey='';
function visibleTime(){
 return ready&&win.isVisible()&&!win.isMinimized?.()&&covered!==2&&displayOn&&!lockedScreen&&!suspended;
}
function sendWater(active,force=false){
 const e=active&&waterQueue[0];
 const key=e?e.id+'-'+(e.age>=60000):'';
 if(force||key!==waterKey){waterKey=key;emit('waterCard',e?{id:e.id,title:e.title,big:e.age>=60000}:null);}
}
function tickReminders(stamp=Date.now()){
 if(typeof stamp!=='number')stamp=Date.now();
 const active=visibleTime(),delta=stamp-lastTick,dt=active&&wasActive&&delta>=0&&delta<=4000?delta:0;
 lastTick=stamp;wasActive=active;
 if(waterQueue.length)waterQueue[0].age+=dt;
 const now=new Date(stamp);
 let changed=false,progress=false;
 for(const e of settings.events){
  if(!e.enabled||!validEvent(e))continue;
  if(e.repeat==='duration'){
    if(!dt)continue;
    progress=true;e.elapsed=(e.elapsed||0)+dt;
    if(e.elapsed<e.minutes*60000)continue;
    e.elapsed%=e.minutes*60000;
  }else{
    if(!dueNow(e,now)||(!active&&e.action==='water'))continue;
    e.last=localDate(now);
    if(e.repeat==='once')e.enabled=false;
  }
  changed=true;
  if(e.action==='water'){
    if(!waterQueue.some(q=>q.id===e.id))waterQueue.push({id:e.id,title:e.title,age:0});
  }else{
    if(active)emit('celebrate',e);
    if(Notification.isSupported())new Notification({title:'小小菠萝蜜',body:e.title,icon:path.join(__dirname,'Boluomi.ico'),silent:true}).show();
  }
 }
 sendWater(active);
 if(changed||(progress&&stamp-checkpoint>=60000)){save();checkpoint=stamp;}
 if(changed)syncPanel();
}
function openCenter(){
 if(panel&&!panel.isDestroyed()){panel.restore();panel.show();panel.focus();syncPanel();return;}
 panel=new BrowserWindow({title:'小小菠萝蜜 · 设置中心',icon:path.join(__dirname,'Boluomi.ico'),width:900,height:660,minWidth:730,minHeight:540,autoHideMenuBar:true,backgroundColor:'#faf9f6',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
 panel.on('closed',()=>{panel=null;});
 panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 panel.webContents.on('will-navigate',ev=>ev.preventDefault());
 panel.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(centerHTML));
}
function panelCommand(m){
 if(m==='init'){
   const bridge="<script>window.inSettings=true;window.desk={action(){},listen(fn){window.addEventListener('message',ev=>{if(ev.source!==parent)return;const [k,v]=ev.data;if(k==='preferences'){fn('plain',v.plain);fn('options',v);}else if(k==='pause'||k==='celebrate'||k==='demo')fn(k,v);});}}</script>";
   const html=fs.readFileSync(path.join(__dirname,'cats.html'),'utf8').replace('<script>',bridge+'<script>');
   panel.webContents.send('state','source',html);syncPanel();return;
 }
 if(m==='reset'){win.setBounds(defaultBounds());wanted=true;applyLayer(true);}
 else if(m==='uninstall'){uninstallPet();return;}
 else if(m.kind==='wear'){
   if(![0,1].includes(m.cat)||!Number.isInteger(m.id)||m.id<0||m.id>43)return;
   const layer=settings.layers[m.cat],slot=m.slot??(m.id?slot36(m.id):-1);
   if(slot===-1&&!m.id)layer.fill(0);
   else {
    if(![0,1,2,3].includes(slot)||(m.id&&slot36(m.id)!==slot))return;
    if(slot!==2&&m.id)layer[2]=0;
    layer[slot]=m.id;
   }
   settings.wear=settings.layers.map(a=>a[2]||a[1]||a[0]||a[3]);emit('options',settings);
 }else if(m.kind==='event'){
   const e=m.event;
   if(!validEvent(e))return;
   const old=settings.events.find(v=>v.id===e.id);
   const item={minutes:e.minutes||60,elapsed:old?.repeat===e.repeat&&old.minutes===e.minutes?old.elapsed||0:0,id:old?.id||randomUUID(),title:e.title.trim(),repeat:e.repeat,date:e.date,time:e.time,action:e.action,enabled:!!e.enabled};
   if(old){
     if(old.time===item.time&&old.date===item.date&&old.repeat===item.repeat)item.last=old.last;
     Object.assign(old,item);
   }else settings.events.push(item);
 }else if(m.kind==='remove')settings.events=settings.events.filter(e=>e.id!==m.id);
 else if(m.kind==='toggle'){
   const e=settings.events.find(v=>v.id===m.id);if(e)e.enabled=!!m.value;
 }else if(m.kind==='timing'){
   const {id,field,value}=m;
   if(!Object.hasOwn(timing,id))return;
   if(field==='reset')delete settings.timers[id];
   else if((field==='wake'&&Object.hasOwn(strikes,id)&&Number.isInteger(value)&&value>=0&&value<=100)||(field==='gap'&&Number.isInteger(value)&&value>=0&&value<=3600)||(field==='length'&&Number.isFinite(value)&&value>=2&&value<=30)){
    settings.timers[id]={...settings.timers[id],[field]:value};
   }else return;
   emit('options',settings);
 }else if(m.kind==='bind'||(m.kind==='act'&&m.value&&Object.hasOwn(binds,m.id))){
   const id=m.id,v=m.kind==='bind'?m.value:binding(settings,id);
   if(!Object.hasOwn(binds,id)||!choices(id).includes(v))return;
   const other=collision(settings,id,v);
   if(other){
    if(panel)panel.webContents.send('state','error',gestures[v]+'已被「'+acts.find(a=>a[0]===other)[1]+'」使用。请先取消勾选该动作，或修改它的操作方式。');
    syncPanel();return;
   }
   if(m.kind==='bind')settings.bindings={...settings.bindings,[id]:v};
   else settings.actions={...settings.actions,[id]:true};
   emit('options',settings);
 }else if(m.kind==='act'&&acts.some(a=>a[0]===m.id&&!(settings.gentle&&a[3]))){settings.actions={...settings.actions,[m.id]:!!m.value};emit('options',settings);}else if(m.kind==='option'){
   const {key,value}=m;
   if(key==='startup'){setStartup(!!value);syncPanel();return;}
   if(key==='width'){
     const b=win.getBounds(),area=screen.getDisplayMatching(b).workArea;
     const width=Math.max(18,Math.min(1200,Math.round(value))),height=Math.round(width*410/580);
     const x=Math.max(area.x,Math.min(area.x+area.width-width,b.x+b.width-width));
     const y=Math.max(area.y,Math.min(area.y+area.height-height,b.y+b.height-height));
     win.setBounds({x,y,width,height});
   }else if(['locked','plain','social','fullscreen','gentle'].includes(key))settings[key]=!!value;
   else if(key==='chance'&&Number.isInteger(value)&&value>=0&&value<=100)settings.chance=value;
   else if(['interval','idle','anger','opacity'].includes(key)&&Number.isInteger(value)&&value>=1&&value<=600)settings[key]=value;
   else return;
   if(key==='locked')applyLock();
   if(key==='opacity'||key==='plain')emit(key,value);
   emit('options',settings);applyLayer(true);
 }else return;
 if(['event','remove','toggle'].includes(m.kind)){
  const id=m.event?.id||m.id;
  waterQueue=waterQueue.filter(q=>q.id!==id);watchDisplay();
 }
 save();menu();syncPanel();tickReminders();
}

const uninstallPet=async()=>{
   const answer=await dialog.showMessageBox({type:'question',message:'退出桌宠并打开卸载向导？',buttons:['取消','打开卸载向导'],defaultId:0,cancelId:0});
   if(answer.response===1){
     const error=await shell.openPath(path.join(__dirname,'Uninstall.exe'));
     if(error)dialog.showErrorBox('无法打开卸载程序',error);else app.quit();
   }
 };
const centerHTML="<!doctype html><meta charset=\"UTF-8\"><title>小小菠萝蜜 · 设置中心</title>\n<style>\n*{box-sizing:border-box}body{margin:0;display:grid;grid-template-columns:188px 1fr;height:100vh;color:#373931;background:#faf9f6;font:14px \"Microsoft YaHei\",sans-serif}aside{padding:24px 12px;background:#eeeee5;display:flex;flex-direction:column;gap:6px}h1{font-size:19px;margin:0 10px 8px}iframe{width:164px;height:116px;border:0;pointer-events:none;margin-bottom:10px}button,input,select{font:inherit;color:inherit;border:1px solid #dadbd3;background:white;border-radius:9px;padding:8px 12px}button{cursor:pointer}button:hover{background:#f5eee1}aside button{background:transparent;border:0;text-align:left;padding:12px 18px}button.active,.primary{background:#365e50;color:white}.primary:hover{background:#254839}main{padding:28px 32px;overflow:auto}h2{margin:0 0 7px;font-size:23px}small,p{color:#70746a;font-size:13px;line-height:1.65}p{margin:0 0 20px}.row,section{border-radius:14px;background:white;padding:16px;margin:10px 0;border:1px solid #e5e5dc}.row,.bar{display:flex;align-items:center;justify-content:space-between;gap:10px}.row>div{flex:1;overflow-wrap:anywhere}input{min-width:0;accent-color:#386452}input[type=checkbox]{width:19px;height:19px;cursor:pointer}input[type=range]{width:40%}output{width:65px;text-align:right}form{display:grid;grid-template-columns:1fr 1fr;gap:13px}label{display:grid;gap:6px;min-width:0}.wide{grid-column:1/-1}[hidden]{display:none!important}#status{margin:auto 8px 0}.danger{color:#aa453e}dialog{border:0;border-radius:16px;width:485px;background:#f8f8f2;padding:25px}dialog::backdrop{background:#242b274d}#large{width:100%;height:auto;aspect-ratio:580/410;background:#edf1ec;border-radius:14px}#list button{font-size:13px;padding:6px 9px}\n.soft{background:#e6efe5}.act{padding:11px 16px}.note{display:block;color:#996021}.act button{font-size:13px}h3{margin:24px 0 4px}aside{overflow:auto}main{min-height:0}summary{cursor:pointer;user-select:none}.folder{margin:14px 0;border-radius:15px;background:#f0f1eb;padding:12px}.folder>summary{font-size:16px;font-weight:bold;padding:6px;color:#365e50}.folder p{padding:2px 6px;margin:10px 0}.item{padding:0;overflow:hidden}.item .row{margin:0;border:0}.tune{border-top:1px solid #efeee5;padding:10px 15px;font-size:13px;color:#527363}.controls28{display:grid;grid-template-columns:1fr 1fr auto;gap:12px;align-items:end;padding:12px 0 4px}.controls28 input{width:100%}.controls28 button{padding:8px}main{scrollbar-gutter:stable}.act button{white-space:nowrap}#fitting{width:min(100%,53vh);display:block;margin-inline:auto;aspect-ratio:580/410;height:auto;background:#eaf0ec;border-radius:16px;margin:0 auto 10px}.closet{display:grid;grid-template-columns:1fr 1fr;gap:12px}.closet section{padding:12px;background:#fff;border:1px solid #deded5;border-radius:15px;min-width:0}.closet select{width:100%;margin-top:7px}.closet button{float:right;font-size:12px;padding:3px 8px}.closet b{color:#335c50}aside{overflow:auto}.closet label{display:grid;grid-template-columns:76px minmax(0,1fr);align-items:center;font-size:13px;margin-top:9px}.closet select{margin:0;padding:6px;font-size:14px}.closet small{display:block;color:#896034;margin-top:6px;font-size:12px}.closet b{line-height:26px}#fitting{width:min(100%,49vh)}</style>\n<aside><h1>小小菠萝蜜</h1><iframe id=\"mini\" sandbox=\"allow-scripts\"></iframe><nav></nav><small id=\"status\">本机时间 · r39</small></aside>\n<main><h2></h2><p id=\"desc\"></p><div id=\"options\"></div>\n<div id=\"schedule\" hidden><section><form id=\"editor\">\n<label class=\"wide\">提醒文字<input id=\"title\" required maxlength=\"32\" placeholder=\"例如，要喝水啦！\"></label>\n<label>重复方式<select id=\"repeat\"><option value=\"annual\">每年</option><option value=\"once\">仅一次</option><option value=\"daily\">每天</option><option value=\"duration\">每隔一段亮屏时间</option><option value=\"weekdays\">周一至周五</option></select></label>\n<label id=\"spanBox\" hidden>每隔多少分钟（60 即一小时）<input id=\"minutes\" type=\"number\" min=\"1\" max=\"1440\" step=\"1\" required value=\"60\"></label><label id=\"clockBox\">提醒时间<input type=\"time\" id=\"time\" value=\"09:00\" required></label>\n<label id=\"when\">日期<input type=\"date\" id=\"date\" required></label>\n<label>动画<select id=\"action\"><option value=\"cake\">生日蛋糕</option><option value=\"heart\">爱心</option><option value=\"gift\">礼物</option><option value=\"water\">喝水</option><option value=\"sign\">小喇叭</option></select></label>\n<div class=\"bar wide\"><button type=\"button\" id=\"preview\">立即预览</button><button type=\"button\" id=\"cancel\" hidden>取消编辑</button><button class=\"primary\" id=\"submit\">添加提醒</button></div>\n</form></section><div id=\"list\"></div></div>\n</main><dialog><iframe id=\"large\" sandbox=\"allow-scripts\"></iframe><div class=\"bar\"><b id=\"caption\">动画预览</b><button id=\"again\">重播</button><button id=\"close\">关闭</button></div></dialog>\n<script>\nconst $=id=>document.getElementById(id),send=m=>desk.action(m);\nconst acts=[\n ['nuzzle','互蹭','小小靠近菠萝蜜，两只轻轻蹭脸'],\n ['yawn','哈欠传染','菠萝蜜先打哈欠，小小跟着犯困'],\n ['blanket','睡梦拍头','菠萝蜜挨着小小睡，尾巴轻拍他的脑袋',1],\n ['steal','抢键盘','小小偷按键，菠萝蜜越甩越快，最后拍爪哈气',1],\n ['roll','四脚朝天','翻身露肚皮，两条后腿交替乱蹬'],\n ['kick','抱住光标踢腿','持续晃动后翻身抱住光标'],\n ['spar','双猫扭打','坐在原地，轮流出爪',1],\n ['head','拍脑袋','菠萝蜜把睡着的小小轻轻拍几下',1],\n ['tail','拍尾巴','小小趁菠萝蜜醒着时拍尾巴',1],\n ['poke','捅屁股','小小悄悄挪近，伸爪戳一下',1],\n ['wave','招财猫','待机时随机举爪招手'],\n ['blink','互相眨眼','两只猫对视，轮流慢慢眨眼'],\n ['nod','歪头回应','两只猫轮流歪头'],\n ['watch','偷偷观察','停下打字时，菠萝蜜看向小小'],\n ['rubA','摸摸菠萝蜜','摸头或身体，慢慢眯眼、摇尾巴、冒爱心'],\n ['rubK','摸摸小小','摸头或身体，小小眯眼、冒爱心'],\n ['lure','逗猫棒','晃动时双爪追光标、后脚按鼠标'],\n ['grabA','菠萝蜜抓光标','靠近菠萝蜜时伸爪'],\n ['grabK','小小抓光标','靠近小小时伸爪'],\n ['wakeA','菠萝蜜起床气','被光标或键盘吵醒时生气，默认关闭。被拍醒由各动作的概率控制',1],\n ['wakeK','小小起床气','被鼠标吵醒时生气，摸他就消气。被拍醒由各动作的概率控制',1],\n ['madK','小小生气','连续逗 3 秒生气，6 秒后追咬',1],\n ['madA','菠萝蜜生气','连续打字、逗弄或被抢键盘时生气',1]\n];\nconst allowed=(cfg,id)=>(cfg.actions?.[id]??(id!=='wakeA'))&&!(cfg.gentle&&acts.some(a=>a[0]===id&&a[3]));\n\nconst binds={rubA:'left',grabA:'hover',rubK:'left',grabK:'hover',lure:'dragLeft',kick:'longLeft'};\nconst gestures={hover:'光标移入',left:'按住左键',middle:'按住中键',dragLeft:'按住左键晃动',dragMid:'按住中键晃动',dragFree:'直接晃动光标',longLeft:'按住左键晃动 2 秒',longMid:'按住中键晃动 2 秒',longFree:'直接晃动光标 2 秒'};\nconst choices=id=>id==='kick'?['longLeft','longMid','longFree']:id==='lure'?['dragLeft','dragMid','dragFree']:['left','hover','middle'];\nconst binding=(cfg,id)=>cfg.bindings?.[id]||binds[id];\nconst collision=(cfg,id,v)=>Object.keys(binds).find(k=>k!==id&&k.slice(-1)===id.slice(-1)&&allowed(cfg,k)&&binding(cfg,k)===v);\nconst strikes={head:'小小',blanket:'小小',poke:'菠萝蜜',tail:'菠萝蜜'};\nconst timing={nuzzle:[45,5],yawn:[30,4.3],blanket:[60,6.1],steal:[45,4.6],roll:[60,3.7],spar:[60,2.45],head:[30,3.81],tail:[30,4.35],poke:[50,3.27],wave:[25,2.2],blink:[20,2.4],nod:[20,2.4],watch:[20,2.4]};\nconst param=(cfg,id,field)=>cfg.timers?.[id]?.[field]??timing[id][field==='gap'?0:1];\nfunction gallery(){\n const root=$('options');\n const intro=document.createElement('div');intro.innerHTML='<div class=\"row soft\"><div><b>温柔模式</b><br><small>开启后会关闭所有涉及生气和打闹的开关，包括两只猫的起床气。关闭温柔模式后，恢复之前的单项设置。</small></div><input type=\"checkbox\" id=\"gentle\" aria-label=\"温柔模式\"></div>';\n root.prepend(intro);$('gentle').onchange=()=>send({kind:'option',key:'gentle',value:$('gentle').checked});\n for(const [title,ids] of [['待机互动',Object.keys(timing)],['抚摸与光标',['rubA','rubK','lure','kick','grabA','grabK']],['生气表情',['wakeA','wakeK','madA','madK']]]){\n  const folder=document.createElement('details');folder.className='folder';folder.open=title==='待机互动';\n  folder.innerHTML='<summary>'+title+'　<small>'+ids.length+' 项</small></summary>';\n  root.append(folder);\n  if(title==='待机互动'){\n   for(const key of ['social','idle','chance','interval'])folder.append($(key).closest('.row'));\n   folder.insertAdjacentHTML('beforeend','<p>打醒概率每轮只判定一次，仅对睡着的猫生效，与光标吵醒的开关分开。进入待机时先尝试一次，此后按总间隔抽取。展开动作可设最短间隔和播放时长。加长播放会重复关键动作，走近和离开各一次。</p>');\n  }\n  if(title==='抚摸与光标')folder.insertAdjacentHTML('beforeend','<p>每只猫单独分配操作。移入、按住、晃动和持续晃动分开识别。晃动时优先逗猫，停下后恢复抚摸或抓光标。</p>');\n  if(title==='生气表情')folder.append($('anger').closest('.row'));\n  for(const id of ids){\n   const [,name,desc]=acts.find(a=>a[0]===id);\n   const row=document.createElement('section');row.className='item';\n   const bar=document.createElement('div');bar.className='row act';\n   const label=document.createElement('div');label.innerHTML='<b>'+name+'</b><br><small>'+desc+'</small><small class=\"note\"></small>';\n   let check=document.createElement('input');check.type='checkbox';check.id='act-'+id;check.setAttribute('aria-label',name);\n   check.onchange=()=>send({kind:'act',id,value:check.checked});\n   if(binds[id]){\n    const select=document.createElement('select');select.id='bind-'+id;select.setAttribute('aria-label',name+'的触发方式');\n    for(const v of choices(id))select.add(new Option(gestures[v],v));\n    select.onchange=()=>send({kind:'bind',id,value:select.value});\n    label.append(document.createElement('br'),select);\n   }\n   bar.append(label,button('预览',()=>preview({demo:id,name})),check);row.append(bar);folder.append(row);\n   if(strikes[id]){\n    const field=document.createElement('div');field.className='row';\n    field.innerHTML='打醒'+strikes[id]+'并生气<input type=\"range\" aria-label=\"打醒概率\" id=\"wake-'+id+'\" min=\"0\" max=\"100\"><output id=\"pct-'+id+'\"></output>';\n    row.append(field);const w=$('wake-'+id);w.oninput=()=>$('pct-'+id).textContent=w.value+'%';\n    w.onchange=()=>send({kind:'timing',id,field:'wake',value:+w.value});\n   }\n   if(timing[id]){\n    const d=document.createElement('details');d.className='tune';d.innerHTML='<summary id=\"summary-'+id+'\"></summary>';\n    const controls=document.createElement('div');controls.className='controls28';\n    for(const [field,caption,min,max,step] of [['gap','最短间隔（秒）',0,3600,1],['length','播放时长（秒）',2,30,.01]]){\n     const l=document.createElement('label'),n=document.createElement('input');\n     Object.assign(n,{type:'number',id:field+'-'+id,min,max,step});\n     n.onchange=()=>{if(n.value===''||!n.checkValidity()){n.value=param(config,id,field);return;}send({kind:'timing',id,field,value:Number(n.value)});};\n     l.append(caption,n);controls.append(l);\n    }\n    controls.append(button('恢复默认',()=>send({kind:'timing',id,field:'reset'})));d.append(controls);row.append(d);\n   }\n  }\n }\n}\nfunction syncGallery(){\n if(page!==1)return;\n\n $('gentle').checked=!!config.gentle;\n $('anger').disabled=!!config.gentle;\n for(const [id,,,rough] of acts){\n  const box=$('act-'+id);\n  if(binds[id])$('bind-'+id).value=binding(config,id);\n  if(strikes[id]){\n   const w=$('wake-'+id);w.value=config.timers?.[id]?.wake??20;w.disabled=config.gentle;\n   $('pct-'+id).textContent=w.value+'%';\n  }\n  box.checked=allowed(config,id);box.disabled=!!(rough&&config.gentle);\n  box.closest('.row').querySelector('button').disabled=box.disabled;\n  box.closest('.row').querySelector('.note').textContent=box.disabled?'温柔模式已关闭此项':!config.social&&timing[id]?'待机互动已暂停':'';\n  if(timing[id]){\n   for(const field of ['gap','length']){const el=$(field+'-'+id);if(document.activeElement!==el)el.value=param(config,id,field);}\n   $('summary-'+id).textContent='最短间隔 '+param(config,id,'gap')+' 秒　·　播放 '+param(config,id,'length')+' 秒';\n  }\n }\n}\nconst pages=['桌宠外观','互动与待机','纪念日','定时提醒','系统设置'];\nconst descriptions=['调整后自动保存，大小以桌宠窗口宽度计算。','点分类可展开或收起。调整后自动保存，预览只在这里播放。','每年按所选月日提醒，2 月 29 日仅在闰年触发。','可选固定时间或按桌宠亮屏时长循环。预览会加速演示放大。全屏、隐藏、锁屏和休眠时暂停计时。喝水卡片点一下确认，显示满 1 分钟未点会放大一倍。','收进托盘会暂停时长计时和喝水提醒，其他固定时间提醒仍可通知。'];\nconst groups=[\n[['width','桌宠大小',18,1200,' px'],['opacity','不透明度',10,100,'%'],['plain','隐藏毛色斑纹'],['reset','恢复默认大小和位置']],\n[['social','双猫待机互动'],['idle','进入待机',3,120,' 秒'],['chance','待机触发概率',0,100,'%'],['interval','总触发间隔',5,600,' 秒'],['anger','连续打字生气阈值',5,100,' 次']],[],[],\n[['startup','开机自启动'],['fullscreen','全屏时自动隐藏'],['locked','置顶防误触（鼠标穿透）'],['uninstall','卸载小小菠萝蜜…']]];\npages.push('猫咪衣柜');descriptions.push('头套、围巾和半身衣可以叠穿。全身衣单独穿，脱下后恢复原搭配。选择后自动保存。');groups.push([]);\nconst looks=[\"原毛\", \"彩球奶糖\", \"蜜蜂花园\", \"星月铃铛\", \"呱呱荷叶\", \"欢迎光临\", \"水手结\", \"草莓奶油\", \"柿柿如意\", \"晴天娃娃\", \"海盐小鱼\", \"雪绒小熊\", \"红梅拜年\", \"海军学院\", \"雏菊草地\", \"蜜桃方格\", \"星空邮局\", \"奶酪吐司\", \"棒球队长\", \"樱桃派\", \"竹林熊猫\", \"奶油恐龙\", \"柴犬\", \"蜂蜜熊\", \"企鹅\", \"大橘套小猫\", \"熊猫\", \"鲨鱼\", \"小鹿邮差\", \"绵羊\", \"蜜糖工蜂\", \"乌萨奇\", \"吉伊\", \"小八\", \"自嘲熊\", \"獭师傅\",\"栗子馒头\",\"狮萨\",\"吉伊小八 · 同色\",\"乌萨奇 · 同色\",\"狮萨 · 同色\",\"栗子馒头 · 同色\",\"獭师傅 · 同色\",\"獭师傅 · 披风围巾\"],types=['围巾与围兜','半身衣','全身衣','头套'];\nfunction wardrobe(){\n const root=$('options');\n root.innerHTML='<iframe sandbox=\"allow-scripts\" title=\"双猫实时试穿\" id=\"fitting\"></iframe><div class=\"closet\"></div>';\n ['菠萝蜜','小小'].forEach((cat,i)=>{\n const card=document.createElement('section');\n card.innerHTML='<button>全部脱下</button><b>'+cat+'</b>';\n root.lastChild.append(card);\n card.firstChild.onclick=()=>send({kind:'wear',cat:i,id:0});\n for(const j of [3,0,1,2]){\n const row=document.createElement('label'),l=document.createElement('select');\n row.textContent=types[j];l.id='slot'+i+'-'+j;l.setAttribute('aria-label',cat+types[j]);\n l.add(new Option('不穿戴',0));\n for(let n=j*10+1;n<=Math.min(37,j*10+10);n++)l.add(new Option(looks[n],n));\n for(const n of j===0?[43]:j===1?[38,39,40,41,42]:[])l.add(new Option(looks[n],n));\n l.onchange=()=>send({kind:'wear',cat:i,slot:j,id:+l.value});\n row.append(l);card.append(row)\n }\n const note=document.createElement('small');note.id='note'+i;card.append(note);\n });\n $('fitting').onload=fitWear;\n}\nfunction fitWear(){\n const view=$('fitting');if(!view||!config||!source)return;\n if(!view.hasAttribute('srcdoc'))view.srcdoc=source;\n view.contentWindow.postMessage(['preferences',{...config,social:false,idle:36000}],'*');\n for(let i=0;i<2;i++){\n const slots=config.layers[i];\n for(let j=0;j<4;j++)$('slot'+i+'-'+j).value=slots[2]&&j!==2?0:slots[j];\n const stash=[3,0,1].map(j=>slots[j]).filter(Boolean).map(n=>looks[n]);\n $('note'+i).textContent=slots[2]&&stash.length?'已暂存 '+stash.join('、'):'';\n }\n}\nfunction pauseMini(){ $('mini').contentWindow.postMessage(['pause',page===5||document.querySelector('dialog').open],'*') }\nlet page=0,config,editing=null;\nfunction button(name,fn){const b=document.createElement('button');b.textContent=name;b.onclick=fn;return b;}\npages.forEach((name,i)=>{const b=button(name,()=>select(i));b.style.width='100%';document.querySelector('nav').append(b);});\nconst today=new Date();$('date').value=new Date(+today-today.getTimezoneOffset()*60000).toISOString().slice(0,10);\nfunction select(i){\n page=i;document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('active',i===j));\n document.querySelector('h2').textContent=pages[i];$('desc').textContent=descriptions[i];\n $('schedule').hidden=i!==2&&i!==3;\n $('options').replaceChildren();\n for(const [key,name,min,max,unit] of groups[i]){\n  const row=document.createElement('div');row.className='row';\n  if(['reset','uninstall'].includes(key)){const b=button(name,()=>send(key));if(key==='uninstall')b.className='danger';row.append(b);}\n  else{\n   const input=document.createElement('input');input.id=key;input.type=min!=null?'range':'checkbox';input.setAttribute('aria-label',name);\n   row.append(name,input);\n   if(min!=null){input.min=min;input.max=max;const out=document.createElement('output');row.append(out);input.oninput=()=>out.textContent=input.value+unit;}\n   input.onchange=()=>send({kind:'option',key,value:min!=null?+input.value:input.checked});\n  }\n  $('options').append(row);\n }\n if(i===1)gallery();if(i===5)wardrobe();clearForm();sync();document.querySelector(\"main\").scrollTop=0;\n}\nfunction clearForm(){\n $('title').placeholder=page===2?'例如，生日快乐！':'例如，要喝水啦！';editing=null;$('minutes').value=60;$('title').value='';$('time').value='09:00';$('repeat').value=page===2?'annual':'daily';\n for(const o of $('repeat').options)o.disabled=(o.value==='annual')!==(page===2);\n $('action').value=page===2?'cake':'water';$('cancel').hidden=true;$('submit').textContent=page===2?'添加纪念日':'添加提醒';changeRepeat();\n}\nfunction changeRepeat(){\n const timed=$('repeat').value==='duration';\n $('spanBox').hidden=$('minutes').disabled=!timed;$('clockBox').hidden=$('time').disabled=timed;\n $('when').hidden=!['annual','once'].includes($('repeat').value);$('date').disabled=$('when').hidden;}\n$('repeat').onchange=changeRepeat;$('cancel').onclick=clearForm;\nfunction eventData(){return {minutes:+$('minutes').value,id:editing,title:$('title').value.trim(),repeat:$('repeat').value,time:$('time').value,date:$('date').value,action:$('action').value,enabled:true};}\n$('editor').onsubmit=e=>{\n e.preventDefault();const item=eventData();\n if(!item.title)return $('title').focus();\n if(item.repeat==='once'&&+new Date(item.date+'T'+item.time)+60000<=Date.now())return alert('请选择还没过去的时间。');\n send({kind:'event',event:item});clearForm();\n};\nfunction sync(){\n if(!config)return;syncGallery();if(page===5)fitWear();\n for(const [key,,min] of groups[page]){\n  const input=$(key);if(!input)continue;\n  if(min!=null){input.value=config[key];input.oninput();}else input.checked=config[key];\n }\n $('mini').contentWindow.postMessage(['preferences',config],'*');pauseMini();\n $('list').replaceChildren();\n for(const e of config.events.filter(e=>(e.repeat==='annual')===(page===2))){\n  const row=document.createElement('div');row.className='row';\n  const check=document.createElement('input');check.type='checkbox';check.checked=e.enabled;check.title='启用提醒';\n  check.onchange=()=>send({kind:'toggle',id:e.id,value:check.checked});\n  const info=document.createElement('div'),detail=document.createElement('small');\n  detail.textContent=e.repeat==='duration'?'每亮屏 '+e.minutes+' 分钟':({daily:'每天',annual:'每年 '+e.date.slice(5),once:e.date,weekdays:'周一至周五'})[e.repeat]+'  '+e.time;\n  info.append(e.title,document.createElement('br'),detail);\n  row.append(check,info,button('预览',()=>preview(e)),button('编辑',()=>{\n   editing=e.id;$('minutes').value=e.minutes||60;for(const key of ['title','date','time','action','repeat'])$(key).value=e[key];\n   changeRepeat();$('cancel').hidden=false;$('submit').textContent='保存并启用';$('title').focus();\n  }),button('删除',()=>{if(confirm('删除「'+e.title+'」？')){if(editing===e.id)clearForm();send({kind:'remove',id:e.id});}}));\n  $('list').append(row);\n }\n}\nlet source;\n$('mini').onload=()=>sync();\nfunction preview(e){\n $('caption').textContent=e.name||'动画预览';$('again').onclick=()=>preview(e);if(!document.querySelector('dialog').open)document.querySelector('dialog').showModal();pauseMini();\n $('large').onload=()=>{const w=$('large').contentWindow;w.postMessage(['preferences',config],'*');w.postMessage([e.demo?'demo':'celebrate',e.demo||e],'*');};\n $('large').srcdoc=source;\n}\n$('preview').onclick=()=>{const e=eventData();if(!e.title)e.title=page===2?'生日快乐！':e.action==='water'?'要喝水啦！':'休息一下吧';preview(e);};\n$('close').onclick=()=>document.querySelector('dialog').close();\ndocument.querySelector('dialog').onclose=()=>{pauseMini();$('large').onload=null;$('large').removeAttribute('srcdoc');};\ndesk.listen((kind,data)=>{if(kind==='source'){source=data;$('mini').srcdoc=source;}if(kind==='settings'){config=data;sync();}if(kind==='error')alert(data);});\nselect(0);send('init');\n</script>\n";
function save(){Object.assign(settings,win.getBounds());try{
 const tmp=prefs+'.new';
 fs.writeFileSync(tmp,JSON.stringify(settings));
 fs.renameSync(tmp,prefs);
 }catch{if(panel)panel.webContents.send('state','error','保存失败，请检查安装目录写入权限。');}}
function emit(kind,value){if(ready)win.webContents.send('state',kind,value);}
let menuOpen=false,covered=0,wanted=false,manual=false,clearSince=0,releaseTimer,retry,lastSample=0;
function applyLayer(raise=false){
 if(!win||win.isDestroyed()||quitting||!ready)return;
 const visible=wanted&&(!settings.fullscreen||covered!==2||manual);
 if(!visible){wasActive=false;sendWater(false);if(win.isVisible()){emit('keys',[]);emit('mask',0);win.hide();}return;}
 if(win.isMinimized())win.restore();
 if(!win.isVisible())win.showInactive();
 if(raise&&!menuOpen&&covered!==1&&!win.isAlwaysOnTop())win.setAlwaysOnTop(true,'floating');
 if(raise&&!menuOpen&&covered!==1)win.moveTop();
}
function show(){
 wanted=true;manual=true;clearSince=0;
 const b=win.getBounds();
 const visible=screen.getAllDisplays().some(({workArea:r})=>
  Math.min(b.x+b.width,r.x+r.width)-Math.max(b.x,r.x)>=Math.min(32,b.width)&&
  Math.min(b.y+b.height,r.y+r.height)-Math.max(b.y,r.y)>=Math.min(24,b.height));
 if(!visible)win.setBounds(defaultBounds());
 settings.opacity=100;win.setOpacity(1);emit('opacity',100);save();menu();
 if(win.webContents.isCrashed?.())win.reload();
 applyLayer(true);emit('mask',mask);last='';
}
function hide(){wanted=false;manual=false;gesture=null;applyLayer();emit('edit',false);}
function applyLock(){
 gesture=null;
 applyLayer();
 win.setIgnoreMouseEvents(!!settings.locked);
 emit('edit',false);
}
const appTarget=path.join(__dirname,'KuroCatDuo.exe');
function startupLink(){return path.join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs','Startup','菠萝蜜和小小.lnk');}
function setStartup(on){
 const link=startupLink();
 try{
  if(on){if(!shell.writeShortcutLink(link,'create',{target:appTarget,cwd:__dirname,icon:path.join(__dirname,'Boluomi.ico'),iconIndex:0}))throw Error();}
  else if(fs.existsSync(link))fs.unlinkSync(link);
  settings.startup=on;save();
 }catch{dialog.showErrorBox('开机自启动','无法更新当前用户的启动快捷方式。');}
 menu();
}
function migrateShortcuts(){
 const old=path.join(app.getPath('desktop'),'菠萝蜜和小小.lnk');
 try{if(path.resolve(shell.readShortcutLink(old).target).toLowerCase()===path.resolve(appTarget).toLowerCase())fs.unlinkSync(old);}catch{}
 if(settings.startup===undefined)setStartup(true);
}
function setLock(value){settings.locked=value;applyLock();save();menu();}
function buildMenu(){return Menu.buildFromTemplate(menuItems())}
function menuItems(){
 return [
 {label:'显示桌宠',click:show},
 {label:'刷新桌宠',click:()=>{
   dragCommand('end');
   gesture=null;
   wanted=true;
   ready=false;
   mask=0;
   last='';
   win.webContents.reloadIgnoringCache();
 }},{label:'收进托盘',click:hide},
 {label:'置顶防误触（鼠标穿透）',type:'checkbox',checked:!!settings.locked,click:item=>{
   setLock(item.checked);
 }},
 {label:'设置中心…',click:openCenter},
 {type:'separator'},{label:'退出',click:()=>app.quit()},
 {type:'separator'},{label:'卸载小小菠萝蜜…',click:uninstallPet}];
}
function menu(){trayMenu=buildMenu();syncPanel();}
let trayMenu;
let quick;
function popup(fromTray){
 if(menuOpen)return;
 menuOpen=true;applyLayer();
 const done=()=>{menuOpen=false;applyLayer(true)};
 const items=menuItems();
 const fallback=()=>{(fromTray?trayMenu:buildMenu()).popup({window:win,callback:done})};
 const pt=screen.getCursorScreenPoint(),r=screen.getDisplayNearestPoint(pt).workArea;
 const width=244,height=290;
 const x=Math.max(r.x,Math.min(pt.x,r.x+r.width-width)),y=Math.max(r.y,pt.y+height>r.y+r.height?pt.y-height:pt.y);
 let w,finished=false;
 function close(i,failed=false){
  if(finished)return;
  finished=true;quick=null;
  if(w&&!w.isDestroyed())w.destroy();
  if(failed)return fallback();
  done();
  if(Number.isInteger(i)&&items[i]?.click)items[i].click({checked:!items[i].checked});
 }
 try{
 w=new BrowserWindow({x,y,width,height,show:false,frame:false,skipTaskbar:true,alwaysOnTop:true,resizable:false,backgroundColor:'#fffefa',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
 quick={w,close};
 w.setAlwaysOnTop(true,'pop-up-menu');
 w.once('blur',()=>close());w.once('closed',()=>close());
 w.webContents.once('render-process-gone',()=>close(null,true));
 const html=`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:7px;border:1px solid #dbded9;background:#fffefa;height:100vh;user-select:none}button{width:100%;display:block;height:36px;text-align:left;padding:0 6px 0 32px;border:none;background:none;border-radius:6px;position:relative;color:#232a27;font:14px "Microsoft YaHei UI",sans-serif}button:hover,button:focus-visible{background:#e5efe9;outline:0}b{font-weight:800;color:#204c40;font-size:15px}span{position:absolute;left:10px}hr{margin:5px 2px;border:0;border-top:1px solid #e5e6e3}</style>${items.map((v,i)=>v.type==='separator'?'<hr>':'<button data-i="'+i+'"><span>'+(v.checked?'✓':v.click===openCenter?'⚙':'')+'</span>'+(v.click===openCenter?'<b>'+v.label+'</b>':v.label)+'</button>').join('')}<script>
 const buttons=[...document.querySelectorAll('button')];
 buttons.forEach(b=>b.onclick=()=>window.desk.action(+b.dataset.i));
 onkeydown=e=>{if(e.key==='Escape')window.desk.action(-1);if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();let i=buttons.indexOf(document.activeElement);buttons[(i<0?(e.key==='ArrowDown'?0:buttons.length-1):i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()}};
 </script>`;
 w.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).then(()=>{if(!finished){w.show();w.focus()}}).catch(()=>close(null,true));
 }catch{close(null,true)}
}
function resized(b,corner,dx,dy){
 const west=corner.endsWith('w'),north=corner.startsWith('n'),ratio=410/580;
 const horizontal=corner==='e'||corner==='w', vertical=corner==='n'||corner==='s';
 const delta=horizontal?(west?-dx:dx):vertical?(north?-dy:dy)/ratio:((west?-dx:dx)+(north?-dy:dy)*ratio)/(1+ratio*ratio);
 const width=Math.max(18,Math.min(1200,Math.round(b.width+delta)));
 const height=Math.round(width*ratio);
 return {x:vertical?Math.round(b.x+(b.width-width)/2):west?b.x+b.width-width:b.x,y:horizontal?Math.round(b.y+(b.height-height)/2):north?b.y+b.height-height:b.y,width,height};
}
function defaultBounds(){const r=screen.getPrimaryDisplay().workArea;return {x:r.x+r.width-390,y:r.y+r.height-279,width:380,height:269};}
function poll(){
 if(!win.isVisible()||!ready)return;
 const p=screen.getCursorScreenPoint();
 if(gesture){
   const g=gesture, dx=p.x-g.p.x,dy=p.y-g.p.y;
   if(Math.abs(dx)+Math.abs(dy)>3)g.moved=true;
   if(g.moved && g.mode!=='drag')win.setBounds(resized(g.b,g.mode,dx,dy));
 }
 const b=win.getBounds(), key=[p.x,p.y,b.x,b.y,b.width].join(',');
 if(key!==last){last=key;const r=screen.getDisplayNearestPoint(p).bounds;
 emit('cursor',[p.x-b.x,p.y-b.y,(p.x-r.x)/r.width,(p.y-r.y)/r.height]);}
}
function dragCommand(command){if(child&&child.stdin&&child.stdin.writable)child.stdin.write(command+'\n');}
function end(){if(!gesture)return;dragCommand('end');poll();if(!gesture.moved&&gesture.mode==='drag')emit('toggle');gesture=null;save();syncPanel();}
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(()=>{
 let b=defaultBounds();
 if(Number.isInteger(settings.width)&&settings.width>=18&&settings.width<=1200&&Number.isInteger(settings.x)&&Number.isInteger(settings.y)){
 const candidate={x:settings.x,y:settings.y+(settings.height===Math.round(settings.width*370/580)?settings.height-Math.round(settings.width*410/580):0),width:settings.width,height:Math.round(settings.width*410/580)};
 if(screen.getAllDisplays().some(({workArea:r})=>candidate.x+48<r.x+r.width&&candidate.x+candidate.width-48>r.x&&candidate.y+24<r.y+r.height&&candidate.y+candidate.height-24>r.y))b=candidate;
 }
 win=new BrowserWindow({...b,minWidth:1,minHeight:1,show:false,frame:false,transparent:true,resizable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true}});
 migrateShortcuts();
 tray=new Tray(path.join(__dirname,'Boluomi.ico'));tray.setToolTip('小小菠萝蜜');tray.on('right-click',()=>popup(true));tray.on('click',show);menu();
 ipcMain.on('action',(event,name)=>{
 if(quick&&event.sender===quick.w.webContents){quick.close(name);return;}
 if(panel&&event.sender===panel.webContents){panelCommand(name);return;}
 if(event.sender!==win.webContents)return;
 if(name==='waterDone'){if(waterKey&&waterQueue.length){waterQueue.shift();sendWater(visibleTime(),true);watchDisplay();}return;}
 if(name==='ready'){ready=true;sendWater(visibleTime(),true);emit('options',settings);emit('plain',!!settings.plain);emit('opacity',settings.opacity||100);applyLock();applyLayer(true);emit('mask',mask);last='';}
 else if(name==='center'&&!settings.locked){emit('edit',false);openCenter();}
 else if(name==='pin'&&!settings.locked){setLock(true);}
 else if(name==='menu'&&!settings.locked){popup(false);}
 else if(!gesture&&!settings.locked&&['drag','n','s','w','e','nw','ne','sw','se'].includes(name)){gesture={mode:name,p:screen.getCursorScreenPoint(),b:win.getBounds(),moved:false};if(name==='drag')dragCommand('drag');}
 else if(name==='end')end();else if(name==='hide'&&!settings.locked)hide();
 });
 win.on('blur',()=>{emit('edit',false);});
 win.on('close',e=>{if(!quitting){e.preventDefault();hide();}});
 wanted=true;
 win.webContents.on('render-process-gone',()=>{ready=false;if(!quitting)win.reload();});
 win.loadFile(path.join(__dirname,'cats.html'));
 powerEvents();reminderTimer=setInterval(tickReminders,1000);startInput();clock=setInterval(()=>{if(covered&&Date.now()-lastSample>2200){covered=0;applyLayer(true);}poll();},16);
 app.on('second-instance',show);
});
function startInput(){
 child=spawn(path.join(__dirname,'PawInput2.exe'),[win.getNativeWindowHandle().readBigUInt64LE().toString()],{windowsHide:true,stdio:['pipe','pipe','ignore']});
 child.stdin.on("error",()=>{});
 readline.createInterface({input:child.stdout}).on('line',line=>{const fields=line.split(" ");const [next,presses,changed,state]=fields.slice(0,4).map(Number);
 if(![0,1,2,3].includes(state))return;
 const transition=covered!==state;covered=state;if(transition&&state===2){wasActive=false;sendWater(false);}lastSample=Date.now();
 if(manual){
   if(state===2)clearSince=0;
   else if(!clearSince)clearSince=lastSample;
   else if(lastSample-clearSince>=1800)manual=false;
 }
 applyLayer(transition);

 const wheel=Number(fields[6]);
 if(wheel&&win.isVisible())emit('wheel',wheel);


 if((next&~mask&12)&&!gesture&&win.isVisible()){
   const p=screen.getCursorScreenPoint(),b=win.getBounds();
   if(p.x<b.x||p.y<b.y||p.x>=b.x+b.width||p.y>=b.y+b.height)emit('edit',false);
 }
 if(win.isVisible())emit('keys',(fields[4]||'').split(',').filter(Boolean).map(Number));
 if(presses>0&&win.isVisible())emit('typing',presses);if((mask&4)&&!(next&4))end();mask=next;if(win.isVisible())emit('mask',mask);});
 const worker=child;
 worker.once('close',()=>{if(quitting||worker!==child)return;covered=0;mask=0;emit('keys',[]);emit('mask',0);applyLayer(true);retry=setTimeout(startInput,1000);});
 worker.on('error',()=>{});
}
app.on('before-quit' ,()=>{quitting=true;if(displayWorker)displayWorker.kill();if(win&&!win.isDestroyed())save();clearInterval(clock);clearInterval(reminderTimer);clearTimeout(releaseTimer);clearTimeout(retry);if(child)child.kill();if(tray)tray.destroy();});
