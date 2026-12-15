import { spawn } from 'node:child_process';

try {
  process.loadEnvFile('.env');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const apiPort = process.env.VERCEL_DEV_PORT || '9999';
const viteHost = process.env.VITE_DEV_HOST || '127.0.0.1';
const children = new Set();
let shuttingDown = false;

function start(command, args, label) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    env: process.env,
  });
  children.add(child);
  child.once('error', (error) => {
    console.error(`[${label}] unable to start ${command}: ${error.message}`);
    shutdown(1);
  });
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!shuttingDown) {
      console.error(`[${label}] exited (${signal || (code ?? 'unknown')}); stopping local development.`);
      shutdown(typeof code === 'number' ? code : 1);
    }
  });
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}

process.once('SIGINT', () => shutdown(130));
process.once('SIGTERM', () => shutdown(143));

console.info(`Starting Vercel Functions on port ${apiPort} and Vite on ${viteHost}:5173.`);
console.info('Requires the Vercel CLI and a linked Vercel project (.vercel/project.json).');
start('vercel', ['dev', '--listen', apiPort], 'vercel');
start('npx', ['vite', '--host', viteHost], 'vite');
