import http from 'node:http';
import {createReadStream,stat} from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf('--port');
const port = i < 0 ? 8792 : Number(process.argv[i+1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.png':'image/png','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream'};
const server = http.createServer((req,res) => {
  const name = req.url.split('?')[0];
  const rel = name === '/' ? 'index.html' : name.slice(1);
  if (!['GET','HEAD'].includes(req.method) ||
      !/^(?:index\.html|(?:three\.min|core)\.js|assets\/[A-Za-z0-9_-]+\.(?:gltf|glb|png|bin))$/.test(rel)) {
    res.writeHead(404).end();
    return;
  }
  const file = path.join(root,rel);
  stat(file,(err,s) => {
    if(err || !s.isFile()) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':types[path.extname(rel)],'Content-Length':s.size,'Cache-Control':'no-cache'});
    if(req.method === 'HEAD') return res.end();
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{
  const url = 'http://127.0.0.1:'+port+'/';
  console.log(url);
  if(process.argv.includes('--open')){
    const [cmd,...args] = process.platform === 'win32' ? ['cmd.exe','/d','/c','start','',url]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open',url];
    spawn(cmd,args,{stdio:'ignore',detached:true}).on('error',()=>console.log('Open '+url)).unref();
  }
});
