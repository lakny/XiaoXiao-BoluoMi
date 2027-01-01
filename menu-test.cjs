const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let main=fs.readFileSync('main.js','utf8'),result='',html='';
const ctx={__dirname,path,settings:{},applyLayer(){},openCenter(){result='center'},hide(){},show(){},uninstallPet(){},setLock(v){result=v},menuOpen:false,screen:{getCursorScreenPoint:()=>({x:1900,y:1020}),getDisplayNearestPoint:()=>({workArea:{x:0,y:0,width:1920,height:1080}})},BrowserWindow:class{constructor(o){assert(o.x+o.width<=1920&&o.y+o.height<=1080)}once(){}webContents={once(){}};setAlwaysOnTop(){}loadURL(s){html=decodeURIComponent(s.split(',')[1]);return Promise.resolve()}isDestroyed(){return false}destroy(){}}};
vm.createContext(ctx);vm.runInContext(main.slice(main.indexOf('function buildMenu'),main.indexOf('function resized')),ctx);
for(const tray of [true,false]){
vm.runInContext('popup('+tray+');quick.close(4)',ctx);assert.equal(result,'center');assert(html.includes('<b>设置中心…</b>'));new vm.Script(html.split('<script>')[1].split('</script>')[0]);vm.runInContext('popup(false);quick.close(3)',ctx);assert.strictEqual(result,true);assert(!ctx.menuOpen)
}
console.log('menu pass')
