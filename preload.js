const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desk',{
  action: name=>ipcRenderer.send('action',name),
  listen: fn=>ipcRenderer.on('state',(_,kind,value)=>fn(kind,value))
});
