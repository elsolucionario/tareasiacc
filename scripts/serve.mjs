import http from 'node:http';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import os from 'node:os';
const root = path.resolve(import.meta.dirname, '../dist');
// npm run wifi: también escucha en la red local para abrir el sitio desde el celular (misma wifi).
const wifi = process.argv.includes('--wifi');
const host = process.env.HOST || (wifi ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || (wifi ? 4180 : 4173));
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon', '.pdf':'application/pdf', '.xml':'application/xml; charset=utf-8', '.txt':'text/plain; charset=utf-8' };
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (target !== root && !target.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
    let file = target;
    const info = await stat(file);
    if (info.isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(302,{Location:url.pathname+'/'+url.search}); return res.end(); }
      file = path.join(file,'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, {'Content-Type':'text/html; charset=utf-8'});
    res.end(await readFile(path.join(root,'404.html')).catch(()=>'Not found'));
  }
});
server.listen(port, host, () => {
  console.log(`Local: http://127.0.0.1:${port}`);
  if (host !== '0.0.0.0') return;
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`Celular (misma wifi): http://${a.address}:${port}`);
  }
});
