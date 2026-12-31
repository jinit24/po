import { createServer } from 'node:http';
import { render } from './app.mjs';

// Only the portable offline version. No account configuration, API or calls.

createServer((req,res)=>{
  if (req.url!=='/' || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src data:; img-src data:; base-uri 'none'; form-action 'none'"});
  res.end(render());
}).listen(3000,'0.0.0.0');
