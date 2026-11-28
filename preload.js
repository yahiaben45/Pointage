const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('api',{
 load:()=>ipcRenderer.invoke('load'),
 save:(d,days)=>ipcRenderer.invoke('save',d,days),
 regen:()=>ipcRenderer.invoke('regen'),
 info:()=>ipcRenderer.invoke('info'),
 openOut:()=>ipcRenderer.invoke('openOut'),
 pickFolder:()=>ipcRenderer.invoke('pickFolder'),
 openFolder:()=>ipcRenderer.invoke('openFolder'),
 autostart:v=>ipcRenderer.invoke('autostart',v),
 fullscreen:()=>ipcRenderer.invoke('fullscreen'),
 saveFile:(n,c)=>ipcRenderer.invoke('saveFile',n,c),
 onFiles:cb=>ipcRenderer.on('files',(e,n)=>cb(n))
});
