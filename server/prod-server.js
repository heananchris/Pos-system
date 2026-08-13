import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.use(cors());

app.use('/api', (req, res, next) => {
  const options = {
    hostname: 'localhost',
    port: 8080,
    path: '/api' + req.url,
    method: req.method,
    headers: {
      ...req.headers,
      host: 'localhost:8080'
    }
  };
  
  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });
  
  proxyReq.on('error', (e) => {
    res.status(500).send('Proxy error');
  });
  
  req.pipe(proxyReq, { end: true });
});

app.use(express.static(path.join(__dirname, '../client/dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
