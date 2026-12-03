import { isIPv4 } from 'node:net';
import { defineConfig,loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function privateAddress(value) {
  if (!isIPv4(value)) return false;
  const [first,second] = value.split('.').map(Number);
  return first === 10 || first === 172 && second >= 16 && second <= 31 || first === 192 && second === 168;
}
function deviceAllowlist(host, clients) {
  const allowed = new Set([host,...clients]);
  const check = req => allowed.has(req.socket.remoteAddress?.replace(/^::ffff:/,''));
  return {
    name:'smartmart-lan-device-allowlist',
    configureServer(server) {
      server.httpServer?.prependListener('upgrade',(req,socket) => {if (!check(req)) socket.destroy();});
      server.middlewares.use((req,res,next) => {
        if (check(req)) return next();
        res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});
        res.end('This device is outside the store allowlist.');
      });
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode,process.cwd(),''), ...process.env };
  const backend = env.API_PROXY_TARGET || 'http://127.0.0.1:4000';
  const lan = env.VITE_LAN === 'true';
  const host = lan ? env.VITE_LAN_HOST : '127.0.0.1';
  const clients = (env.VITE_LAN_ALLOWED_CLIENTS || '').split(',').map(value => value.trim()).filter(Boolean);
  if (lan && (!privateAddress(host) || !clients.length || clients.some(value => !privateAddress(value) || value === host))) {
    throw new Error('LAN mode requires a private VITE_LAN_HOST and at least one separate private IPv4 address in VITE_LAN_ALLOWED_CLIENTS.');
  }
  return {
    plugins:[...(lan ? [deviceAllowlist(host,clients)] : []),react(),tailwindcss()],
    server:{
      host,port:5173,strictPort:true,allowedHosts:(env.VITE_ALLOWED_HOSTS || '').split(',').map(value => value.trim()).filter(Boolean),
      proxy:{ '/api':backend,'/uploads':backend,'/socket.io':{ target:backend,ws:true } },
    },
    build:{ rollupOptions:{ output:{ manualChunks(id) {
      if (/node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/.test(id)) return 'three-core';
      if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-') || id.includes('node_modules/victory-vendor')) return 'charts';
      if (/node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion';
    } } } },
  };
});
