const {app,BrowserWindow,Menu,ipcMain,shell,dialog}=require('electron');
const fs=require('fs'),path=require('path'),XLSX=require('xlsx');
if(!app.requestSingleInstanceLock())app.quit();
let win,lastD=null;const pending=new Set();
const dir=()=>app.getPath('userData'),file=()=>path.join(dir(),'pointage-data.json');
const z=n=>String(n).padStart(2,'0'),dk=t=>{const d=new Date(t);return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())},hm=t=>{const d=new Date(t);return z(d.getHours())+':'+z(d.getMinutes())};
const dur=ms=>{const m=Math.round(ms/60000);return Math.floor(m/60)+'h'+z(m%60)};
const outDir=d=>(d&&d.cfg&&d.cfg.folder)||path.join(app.getPath('documents'),'Pointage Maroua Merdji');
function read(){try{return JSON.parse(fs.readFileSync(file(),'utf8'))}catch(e){return null}}
function write(d){
 fs.mkdirSync(dir(),{recursive:true});
 const t=file()+'.tmp';fs.writeFileSync(t,JSON.stringify(d));fs.renameSync(t,file());
 const b=path.join(dir(),'backups');fs.mkdirSync(b,{recursive:true});
 fs.writeFileSync(path.join(b,'backup-'+dk(Date.now())+'.json'),JSON.stringify(d));
 const all=fs.readdirSync(b).filter(f=>f.startsWith('backup-')).sort();
 while(all.length>30)fs.unlinkSync(path.join(b,all.shift()));
}
/* ---- fichiers Excel quotidiens : Entrées / Sorties ---- */
function dayData(d,k){
 const by={};(d.logs||[]).forEach(l=>{if(dk(l.t)===k)(by[l.w]=by[l.w]||[]).push(l.t)});
 const ids=new Set((d.workers||[]).filter(w=>w.active!==false).map(w=>w.id));Object.keys(by).forEach(i=>ids.add(i));
 return [...ids].map(id=>{const w=(d.workers||[]).find(x=>x.id===id)||{name:'(supprimé / محذوف)',card:'',job:''};
  const t=(by[id]||[]).sort((a,b)=>a-b),ins=t.filter((_,i)=>i%2===0),outs=t.filter((_,i)=>i%2===1);let h=0;for(let i=0;i+1<t.length;i+=2)h+=t[i+1]-t[i];
  return {w,t,ins,outs,h}}).sort((a,b)=>a.w.name.localeCompare(b.w.name));
}
function book(name,title,head,rows,wid){
 const ws=XLSX.utils.aoa_to_sheet([[title],[],head].concat(rows));ws['!cols']=wid.map(w=>({wch:w}));
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,name);return XLSX.write(wb,{type:'buffer',bookType:'xlsx'});
}
function writeDay(d,k){
 const rows=dayData(d,k);if(!rows.some(r=>r.t.length))return;
 const o=outDir(d);fs.mkdirSync(o,{recursive:true});const dmy=k.split('-').reverse().join('/');
 const E=rows.map((r,i)=>[i+1,r.w.name,r.w.job||'',r.w.card||'',r.ins[0]?hm(r.ins[0]):'',r.t.length?'Présent / حاضر':'Absent / غائب',r.ins.slice(1).map(hm).join(' , ')]);
 const X=rows.map((r,i)=>[i+1,r.w.name,r.w.job||'',r.w.card||'',r.outs.length?hm(r.outs[r.outs.length-1]):'',r.outs.length?dur(r.h):'',
  !r.t.length?'Absent / غائب':!r.outs.length?'Sortie non enregistrée / لم يسجّل الخروج':(r.t.length%2?'De retour, pas encore sorti / عاد ولم يخرج':'OK'),r.outs.slice(0,-1).map(hm).join(' , ')]);
 fs.writeFileSync(path.join(o,k+' Entrées.xlsx'),book('Entrées','Agence Maroua Merdji — Entrées / دخول العمال — '+dmy,['N°','Nom / الاسم','Poste / الوظيفة','N° carte / البطاقة','Heure d’entrée / وقت الدخول','Statut / الحالة','Autres entrées / دخول آخر'],E,[5,30,20,16,20,22,20]));
 fs.writeFileSync(path.join(o,k+' Sorties.xlsx'),book('Sorties','Agence Maroua Merdji — Sorties / خروج العمال — '+dmy,['N°','Nom / الاسم','Poste / الوظيفة','N° carte / البطاقة','Heure de sortie / وقت الخروج','Heures travaillées / ساعات العمل','Statut / الحالة','Autres sorties / خروج آخر'],X,[5,30,20,16,20,22,34,20]));
}
function attempt(k){try{writeDay(lastD,k);pending.delete(k)}catch(e){pending.add(k)}}
const notify=()=>{if(win&&!win.isDestroyed())win.webContents.send('files',pending.size)};
setInterval(()=>{if(lastD&&pending.size){[...pending].forEach(attempt);notify()}},20000);
ipcMain.handle('load',()=>read());
ipcMain.handle('save',(e,d,days)=>{write(d);lastD=d;(days||[]).forEach(attempt);notify();return true});
ipcMain.handle('regen',()=>{const d=read();if(!d)return 0;lastD=d;const ks=[...new Set((d.logs||[]).map(l=>dk(l.t)))];ks.forEach(attempt);notify();return ks.length});
ipcMain.handle('info',()=>({path:file(),folder:outDir(lastD||read()),version:app.getVersion(),autostart:app.getLoginItemSettings().openAtLogin}));
ipcMain.handle('openOut',()=>{const o=outDir(lastD||read());fs.mkdirSync(o,{recursive:true});shell.openPath(o)});
ipcMain.handle('pickFolder',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});return r.canceled?null:r.filePaths[0]});
ipcMain.handle('openFolder',()=>{fs.existsSync(file())?shell.showItemInFolder(file()):shell.openPath(dir())});
ipcMain.handle('autostart',(e,v)=>{app.setLoginItemSettings({openAtLogin:!!v});return true});
ipcMain.handle('fullscreen',()=>{win.setFullScreen(!win.isFullScreen())});
ipcMain.handle('saveFile',async(e,name,content)=>{
 const r=await dialog.showSaveDialog(win,{defaultPath:name});
 if(r.canceled||!r.filePath)return null;
 fs.writeFileSync(r.filePath,content,'utf8');return r.filePath;
});
function create(){
 win=new BrowserWindow({width:1240,height:800,minWidth:900,minHeight:600,show:false,autoHideMenuBar:true,
  icon:path.join(__dirname,'icon.png'),title:'Pointage — Agence Maroua Merdji',
  webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false}});
 win.maximize();win.once('ready-to-show',()=>win.show());
 win.loadFile('index.html');
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
}
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(()=>{
 lastD=read();
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Affichage',submenu:[{role:'togglefullscreen',label:'Plein écran (F11)'},{role:'zoomIn',label:'Zoom +'},{role:'zoomOut',label:'Zoom -'},{role:'resetZoom',label:'Zoom normal'}]}]));
 create();
});
app.on('window-all-closed',()=>app.quit());
