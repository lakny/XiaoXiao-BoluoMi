const vm=require('vm'),fs=require('fs'),assert=require('assert');
const js=fs.readFileSync('main.js','utf8');
const panel=JSON.parse(js.match(/const centerHTML=(.*);\r?\n/)[1]);
const getScript=html=>html.split('<script>')[1].split('</script>')[0];
new vm.Script(getScript(panel));new vm.Script(getScript(fs.readFileSync('cats.html','utf8')));
const c={covered:0,Date,settings:{},randomUUID:require('crypto').randomUUID,app:{setName(){}},require,Notification:{isSupported:()=>false},ready:true,win:{isVisible:()=>true},save(){},menu(){},emit(){},panel:null};
vm.createContext(c);const run=s=>vm.runInContext(s,c);
run(js.slice(js.indexOf('app.setName'),js.indexOf('const uninstallPet')));
run("const e={enabled:true,title:'小小',date:'2026-07-04',action:'cake',repeat:'annual',time:'09:30'}");
assert(run("dueNow(e,new Date(2027,6,4,9,30))"));
assert(!run("dueNow({...e,last:'2027-07-04'},new Date(2027,6,4,9,30))"));
assert(!run("dueNow({...e,repeat:'weekdays'},new Date(2027,6,4,9,30))"));
assert(run("dueNow({...e,repeat:'weekdays'},new Date(2027,6,5,9,30))"));
assert(run("dueNow({...e,repeat:'daily'},new Date(2027,6,4,9,30))"));
assert(!run("dueNow({...e,repeat:'once'},new Date(2027,6,4,9,30))"));
run("panelCommand({kind:'event',event:e})");assert.equal(c.settings.events.length,1);
run("panelCommand({kind:'event',event:{...settings.events[0],title:'test'}})");assert.equal(c.settings.events[0].title,'test');
run("panelCommand({kind:'remove',id:settings.events[0].id})");assert.equal(c.settings.events.length,0);
console.log('schedule pass');
const canvas=require('@napi-rs/canvas');
let now=100,receive,frames=[];
function surface(width,height){
 const cv=canvas.createCanvas(width,height);
 Object.assign(cv,{style:{},clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({left:0,top:0,width,height})});
 return cv;
}
const elements={'#adult':surface(578,500),'#kit':surface(441,420),'.stage':{appendChild(){},style:{}}};
const world={window:{devicePixelRatio:1,addEventListener(){}},document:{querySelector:k=>elements[k]||{},querySelectorAll:()=>[],addEventListener(){},createElement:()=>surface(580,410),body:{classList:{contains:()=>false}}},Path2D:canvas.Path2D,performance:{now:()=>now},requestAnimationFrame:f=>{frames.push(f);return frames.length},cancelAnimationFrame(){},setInterval(){},ResizeObserver:class{observe(){}},desk:{action(){},listen:f=>receive=f},console};
vm.createContext(world);
const pet=s=>vm.runInContext(s,world);
pet(getScript(fs.readFileSync('cats.html','utf8')).replace('IDLE_RENDER_AFTER_MS = 3000','IDLE_RENDER_AFTER_MS = 9999999'));
receive('options',c.settings);
Object.assign(elements['.stage'],{clientWidth:580,clientHeight:410})
for(const [k,x,y] of [['#adult',-100,-55],['#kit',184,7]]){let el=elements[k];el.getBoundingClientRect=()=>({left:x,top:y,width:el.width,height:el.height})}
function step(ms){now+=ms;const queue=frames;frames=[];for(const f of queue)f(now);}
function snap(name){let cv=surface(580,410),g=cv.getContext('2d');g.fillStyle='#edf1ec';g.fillRect(0,0,580,410);g.drawImage(elements['#adult'],-100,-55);g.drawImage(elements['#kit'],184,7);g.drawImage(pet('overlay'),0,0);fs.writeFileSync(name+'.png',cv.toBuffer('image/png'))}
step(30);console.log(pet('cats.map(c=>[c.catHeight,c.getViewportTransform(),...[.24,.65,.84,1].map(t=>toStage(c,c.spinePoint(t,0))),toStage(c,c.drawnTailTip)] )'));snap('orig')
for(const [id] of pet('acts')){
 pet('demoStart("'+id+'")')
 let got=false;
 for(let i=0;i<160;i+=16){
  step(800);
  if(false&&i===4*Math.floor(({groom:24,sniff:24,yawn:24,steal:27,blanket:58,kick:55,madK:132,madA:132,rubA:68,rubK:68}[id]??30)/4))snap(id);
  if(pet('!!kitten.roll'))got=true;
 }
 console.log(id,got,pet('[scene?.kind,kitten.fury]'))
 pet('stopRoutine(performance.now());demo=null;swipe=pointer=petHold=lure=null;')
}
c.covered=0;c.applyLayer=()=>{};
assert(panel.includes('温柔模式'));
for(const value of [false,true]){
 run("panelCommand({kind:'act',id:'wakeK',value:"+value+"})");
 receive('options',c.settings);
 pet('kitten.grumpUntil=0;kitten.triggerSleepDemo();kitten.wakeCat(performance.now())');
 assert.equal(pet('kitten.grumpUntil>performance.now()'),value);
}
run("panelCommand({kind:'timing',id:'roll',field:'gap',value:120});panelCommand({kind:'timing',id:'roll',field:'length',value:8.5});panelCommand({kind:'option',key:'chance',value:0})");
assert.equal(c.settings.chance,0);assert.equal(c.settings.timers.roll.length,8.5);
receive('options',c.settings);
pet("clearScene(performance.now());demo=null;preferences.actions=Object.fromEntries(Object.keys(timing).map(id=>[id,id==='roll']));mask=0;lastKeys=lastMouse=-1e8;lastTry=-Infinity;lastAct.clear();schedule(10000)");
assert(!pet('scene'));
pet("preferences.chance=100;schedule(39999)");assert(!pet('scene'));
pet('schedule(40000);routine(48490)');assert(pet("scene.kind==='roll'"));
pet('routine(48501);schedule(159999)');assert(!pet('scene'));
pet('schedule(160000)');assert(pet("scene.kind==='roll'"));
pet('clearScene(160000);demoStart("roll");routine(demo.start+8450)');assert(pet("scene.kind==='roll'"));
pet('routine(demo.start+8501)');assert(!pet('scene'));
for(const id of pet('Object.keys(timing)')){
 pet('demoStart("'+id+'")')
 for(let k=1;k<=50;k++){
  pet('routine(demo.start+'+k+'*param(preferences,demo.id,"length")*19.9)');
  assert(!pet('adult.walk&&kitten.walk'),id);
  if(id==='spar')assert(pet('!adult.walk&&!kitten.walk'));
 }
 pet('stopRoutine(performance.now());demo=null;')
}
console.log('rates, interval, duration, preview, solo movement pass');
pet("function countHits(id,sec){preferences.timers={[id]:{length:sec}};demoStart(id);let peak=false,n=0;const start=scene.start;for(let ms=0;ms<sec*1000;ms+=20){routine(start+ms);const p=(id==='blanket'?adult.tailTap:id==='head'?headReach:adult.hiss)>.9;if(p&&!peak)n++;peak=p;}stopRoutine(performance.now());demo=null;return n}");
const hits=pet("[countHits('head',3.81),countHits('head',8),countHits('blanket',6.1),countHits('blanket',12),countHits('steal',9)]");console.log(hits);assert.deepEqual([...hits],[4,11,3,9,1]);
assert.equal(pet("preferences.actions.madA=false;countHits('steal',9)"),0)
pet("demo=null;clearScene(performance.now());swipe=pointer=petHold=null;mask=0")
const sync=()=>receive('options',JSON.parse(JSON.stringify(c.settings)))
function action(id,v){run("panelCommand({kind:'act',id:'"+id+"',value:"+v+"})");sync()}
function toggle(v){run("panelCommand({kind:'option',key:'gentle',value:"+v+"})");sync()}
function wake(wanted){
 pet('adult.grumpUntil=0;adult.triggerSleepDemo();adult.wakeCat(performance.now())')
 assert.equal(pet('adult.grumpUntil>performance.now()'),wanted)
}
c.settings.actions={wakeA:false};sync();wake(false);action('madA',false);action('wakeA',true);wake(true);action('poke',false);
toggle(true);assert(c.settings.gentle);assert(!pet('adult.grumpUntil'));wake(false)
for(const id of ['madA','madK','wakeA','wakeK','blanket','head','poke','spar','steal','tail'])assert(!pet('ok("'+id+'")'),id);
for(const id of ['rubA','rubK','nuzzle','lure','blink','wave','roll'])assert(pet('ok("'+id+'")'),id)
toggle(false);wake(true);assert(!pet("ok('poke')||ok('madA')"));assert(pet("ok('wakeK')&&ok('madK')"))
action('wakeA',false);action('madA',true);wake(false);receive('typing',25);assert(pet('adult.isCross'));
toggle(true);assert(!pet('adult.isCross'));console.log('wake defaults, individual controls, gentle mode restoration & typing pass')
toggle(false);
run("panelCommand({kind:'bind',id:'rubA',value:'hover'})");assert.equal(run("binding(settings,'rubA')"),'left')
action('grabA',false);run("panelCommand({kind:'bind',id:'rubA',value:'hover'})");action('grabA',true);assert(!c.settings.actions.grabA)
run("panelCommand({kind:'bind',id:'grabA',value:'middle'})");action('grabA',true);sync()
pet("clearScene(performance.now());demo=null;pointer=[175,110];mask=0;lastKeyboardEvent=-Infinity;cursorPaw(performance.now())");assert(pet("adult.pleased"))
pet("mask=16;cursorPaw(performance.now())");assert(pet("!adult.pleased&&swipe.cat===adult"))
pet('mask=0;swipe=null;pointer=null')
for(const id of ['head','poke','blanket','tail'])for(const pct of [0,100]){
 pet('preferences.timers={'+id+':{wake:'+pct+'}};demoStart("'+id+'");for(let i=0;i<2600;i+=40)routine(demo.start+i)');
 assert.equal(pet('!!scene.woken'),pct===100,id)
 pet('stopRoutine(performance.now());demo=null')
}
console.log("conflict, hover, middle, wake rates pass")
run("settings.events=[{...e,action:'water',repeat:'duration',minutes:60,id:'water'}];lastTick=0;wasActive=false;let tt=10000;function pass(n){for(let i=0;i<n;i++)tickReminders(tt+=1000)};pass(1801);covered=2;pass(4000);covered=0;lockedScreen=true;pass(1000);lockedScreen=false;displayOn=false;pass(3600);displayOn=true;win.isVisible=()=>false;pass(3600);win.isVisible=()=>true;pass(1800)")
assert.equal(run('waterQueue.length'),0);run('pass(1)');assert.equal(run('waterQueue.length'),1)
run("pass(59);covered=2;pass(65)");assert.equal(run("waterQueue[0].age"),59000);assert(!run('waterKey'))
run('covered=0;pass(2)');assert.equal(run('waterKey'),'water-true')
receive('waterCard',{title:'喝水',big:true});assert(pet('waterHit.w===496'));assert(pet('drink(300,60)'));assert(!pet('waterHit'))
console.log('visible hour, pause and water doubling, ack pass')
