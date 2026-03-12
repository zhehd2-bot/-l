const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
let patients = [];

let QRCode = null;
try { QRCode = require('qrcode'); } catch(e) {}

function readBody(req, cb) {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', () => { try { cb(JSON.parse(body)); } catch(e) { cb({}); } });
}

function sendHTML(res, file) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fs.readFileSync(path.join(__dirname, file), 'utf8'));
}

function sendJSON(res, data) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const { method, url } = req;

  if (method === 'GET' && url === '/')        return sendHTML(res, 'patient.html');
  if (method === 'GET' && url === '/desk')    return sendHTML(res, 'desk.html');

  if (method === 'GET' && url === '/qr.png') {
    if (!QRCode) { res.writeHead(503); return res.end('QR unavailable'); }
    const baseUrl = process.env.BASE_URL || `http://localhost:${PORT}`;
    QRCode.toBuffer(baseUrl + '/', { width: 260, margin: 2 }, (err, buf) => {
      if (err) { res.writeHead(500); return res.end('error'); }
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(buf);
    });
    return;
  }

  if (method === 'POST' && url === '/submit') {
    readBody(req, data => {
      patients.unshift({
        id: Date.now(),
        name: data.name || '이름없음',
        area: data.area || '',
        duration: data.duration || '',
        symptom: data.symptom || '',
        time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
        status: 'waiting'
      });
      if (patients.length > 200) patients = patients.slice(0, 200);
      sendJSON(res, { ok: true });
    });
    return;
  }

  if (method === 'GET' && url === '/list') return sendJSON(res, patients);

  if (method === 'POST' && (url === '/done' || url === '/undone')) {
    readBody(req, data => {
      const p = patients.find(p => p.id === data.id);
      if (p) p.status = url === '/done' ? 'done' : 'waiting';
      sendJSON(res, { ok: true });
    });
    return;
  }

  res.writeHead(404); res.end('Not found');

}).listen(PORT, '0.0.0.0', () => {
  console.log(`\n서버 실행 중 → http://localhost:${PORT}\n`);
});
