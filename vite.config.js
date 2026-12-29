import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';
import { cp, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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
function developerShell() {
  return { name: 'sgs-developer-shell', configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!/^\/developer(?:\/|\?|$)/.test(req.url) || !['GET', 'HEAD'].includes(req.method)) return next();
      try {
        const raw = await readFile(new URL('./developer/index.html', import.meta.url), 'utf8');
        const html = await server.transformIndexHtml('/developer/index.html', raw);
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(req.method === 'HEAD' ? undefined : html);
      } catch (error) { next(error); }
    });
  } };
}
function androidAssets(admin = false) {
  const emptyStyle = '\0sgs-android-empty-style';
  const staffStyles = new Set(['./styles/admin-app.css', './styles/admin-mobile-app.css', './styles/staff-depth.css']);
  return {
    name: 'sgs-android-assets',
    resolveId(source, importer) {
      if (!admin && staffStyles.has(source) && /[/\\]src[/\\]App\.jsx$/.test(importer || '')) return emptyStyle;
    },
    load(id) {
      if (id === emptyStyle) return '';
    },
    async writeBundle({ dir }) {
      await Promise.all(['fonts', 'licenses', 'media', 'startup', ...(!admin ? ['surya.webmanifest'] : [])].map(name =>
        cp(fileURLToPath(new URL('./public/' + name, import.meta.url)), resolve(dir, name), { recursive: true })
      ));
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode,process.cwd(),''), ...process.env };
  const backend = env.API_PROXY_TARGET || 'http://127.0.0.1:4000';
  const android = mode === 'android';
  const adminAndroid = mode === 'android-admin';
  const lan = env.VITE_LAN === 'true';
  const host = lan ? env.VITE_LAN_HOST : '127.0.0.1';
  const clients = (env.VITE_LAN_ALLOWED_CLIENTS || '').split(',').map(value => value.trim()).filter(Boolean);
  if (lan && (!privateAddress(host) || !clients.length || clients.some(value => !privateAddress(value) || value === host))) {
    throw new Error('LAN mode requires a private VITE_LAN_HOST and at least one separate private IPv4 address in VITE_LAN_ALLOWED_CLIENTS.');
  }
  return {
    ...((android || adminAndroid) && { publicDir: false }),
    plugins:[...(lan ? [deviceAllowlist(host,clients)] : []),android || adminAndroid ? androidAssets(adminAndroid) : developerShell(),react(),tailwindcss()],
    server:{
      host,port:5173,strictPort:true,allowedHosts:(env.VITE_ALLOWED_HOSTS || '').split(',').map(value => value.trim()).filter(Boolean),
      proxy:{ '/api':backend,'/uploads':backend,'/socket.io':{ target:backend,ws:true } },
    },
    build:{ target:["chrome101","edge101","firefox104","safari15"], rollupOptions:{ input:adminAndroid ? { admin:fileURLToPath(new URL('./admin-android.html',import.meta.url)) } : { store:fileURLToPath(new URL('./index.html',import.meta.url)), ...(!android && { developer:fileURLToPath(new URL('./developer/index.html',import.meta.url)) }) }, output:{ onlyExplicitManualChunks:true, manualChunks(id) {
      if (/node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/.test(id)) return 'three-core';
      if (id.includes('node_modules/gsap')) return 'gsap';
      if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-') || id.includes('node_modules/victory-vendor')) return 'charts';
      if (/node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion';
    } } } },
  };
});
