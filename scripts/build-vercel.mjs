import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// This app's document and browser scripts do not require an SSR runtime.
// Package the authored document rather than publishing Cloudflare server output.
const root = resolve(import.meta.dirname, '..');
const output = resolve(root, '.vercel/output');
const source = await readFile(resolve(root, 'app/index-document.ts'), 'utf8');
const match = source.match(/^export const workbookHTML = ("(?:[^"\\]|\\.)*");\s*$/s);
if (!match) throw new Error('Cannot read the workbook document; refusing to publish an empty site.');
const html = JSON.parse(match[1]);
if (!html.startsWith('<!doctype html>')) throw new Error('Invalid workbook document.');
await mkdir(resolve(output, 'static'), { recursive: true });
await cp(resolve(root, 'public'), resolve(output, 'static'), { recursive: true });
const syncPath = resolve(output, 'static/sync.js');
const syncSource = await readFile(syncPath, 'utf8');
await writeFile(syncPath, syncSource.replace("cloud.message=error.status===401?", "cloud.message=error.code==='account_backend_unavailable'?'Saved on this device':error.status===401?"));
await writeFile(resolve(output, 'static/index.html'), html);
const apiDir = resolve(output, 'functions/account.func');
await mkdir(apiDir, { recursive: true });
await writeFile(resolve(apiDir, '.vc-config.json'), JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs' }));
await writeFile(resolve(apiDir, 'index.mjs'), `export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 503;
  res.end(JSON.stringify({error:'Account sync and stored downloads are available in the ChatGPT Sites edition. Your notes remain saved on this device.',code:'account_backend_unavailable'}));
}\n`);
await writeFile(resolve(output, 'config.json'), JSON.stringify({ version: 3, routes: [
  { src: '/api(?:/.*)?', dest: '/account' },
  { src: '^/$', dest: '/index.html' },
  { handle: 'filesystem' }
] }, null, 2));
console.log('Vercel output ready: workbook homepage, browser assets, and explicit account API status.');
