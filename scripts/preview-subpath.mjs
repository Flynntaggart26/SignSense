import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';

const root=resolve('dist');
const port=Number(process.argv[2]??process.env.PREVIEW_PORT??5395);
const prefix='/signsense/';
const types=new Map([
  ['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],['.mjs','text/javascript; charset=utf-8'],['.cjs','text/javascript; charset=utf-8'],['.css','text/css; charset=utf-8'],
  ['.json','application/json; charset=utf-8'],['.wasm','application/wasm'],['.svg','image/svg+xml'],['.png','image/png'],
  ['.pdf','application/pdf'],['.mp4','video/mp4'],['.vtt','text/vtt; charset=utf-8'],['.task','application/octet-stream'],
]);

createServer(async(request,response)=>{
  try {
    const pathname=new URL(request.url??'/',`http://127.0.0.1:${port}`).pathname;
    if(request.method!=='GET'&&request.method!=='HEAD'){response.writeHead(405).end();return}
    if(pathname!==prefix&&!pathname.startsWith(prefix)){response.writeHead(404).end();return}
    const relative=pathname===prefix?'index.html':decodeURIComponent(pathname.slice(prefix.length));
    const path=resolve(root,relative);
    if(path!==root&&!path.startsWith(root+sep)){response.writeHead(403).end();return}
    const body=await readFile(path);
    response.writeHead(200,{'content-type':types.get(path.slice(path.lastIndexOf('.')))??'application/octet-stream','content-length':body.length});
    if(request.method==='HEAD')response.end();else response.end(body);
  } catch {response.writeHead(404).end('Not found')}
}).listen(port,'127.0.0.1');
console.log(`Production preview: http://127.0.0.1:${port}${prefix}`);
