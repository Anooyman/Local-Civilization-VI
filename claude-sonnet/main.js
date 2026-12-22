const {app,BrowserWindow,Menu,protocol,net}=require('electron'),path=require('path'),{pathToFileURL}=require('url');
app.commandLine.appendSwitch('ignore-gpu-blocklist');app.commandLine.appendSwitch('force_high_performance_gpu');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
app.whenReady().then(()=>{protocol.handle('app',r=>net.fetch(pathToFileURL(path.join(__dirname,decodeURIComponent(new URL(r.url).pathname))).toString()));
 Menu.setApplicationMenu(null);const w=new BrowserWindow({width:1400,height:900,title:'寰宇纪元',backgroundColor:'#10283a'});w.maximize();
 w.webContents.on('before-input-event',(e,i)=>{if(i.type=='keyDown'&&i.key=='F11')w.setFullScreen(!w.isFullScreen())});w.loadURL('app://game/index.html')});
app.on('window-all-closed',()=>app.quit());
