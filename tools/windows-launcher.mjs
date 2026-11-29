import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { once } from 'node:events';

const root = realpathSync.native(process.cwd()).toLowerCase();
const id = createHash('sha256').update(root).digest('hex').slice(0, 24);
const pipe = '\\\\.\\pipe\\cymatyx-' + id;

async function stop() {
  const socket = createConnection(pipe);
  socket.setEncoding('utf8');
  try {
    let reply = '';
    for await (const chunk of socket) reply += chunk;
    if (reply.trim() !== 'Cymatyx stopped.') throw new Error('Shutdown was interrupted.');
    console.log(reply.trim());
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.log('Cymatyx is already stopped for this launcher.');
  }
}

async function start() {
  let vite;
  let startup;
  let shutdown;
  const control = createServer(socket => {
    socket.on('error', () => {});
    close().then(() => socket.end('Cymatyx stopped.\n'), () => socket.destroy());
  });

  function close() {
    if (!shutdown) {
      control.close();
      shutdown = (async () => {
        try { await startup; }
        finally { await vite?.close(); }
      })();
    }
    return shutdown;
  }

  try {
    control.listen(pipe);
    await once(control, 'listening');
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.log('Cymatyx is already starting or running for this checkout.');
    return;
  }

  process.once('SIGINT', () => close().catch(console.error));
  startup = (async () => {
    const { createServer: createViteServer } = await import('vite');
    const setup = spawn(process.execPath, ['speech/install.mjs'], { stdio: 'inherit' });
    const [code] = await once(setup, 'close');
    if (code !== 0) throw new Error('Local speech setup did not complete.');
    if (shutdown) return;
    vite = await createViteServer({ server: { open: true } });
    await vite.listen();
    vite.printUrls();
  })();
  try { await startup; }
  catch (error) {
    await close().catch(() => {});
    throw error;
  }
}

try {
  if (process.argv[2] === 'stop') await stop();
  else await start();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
