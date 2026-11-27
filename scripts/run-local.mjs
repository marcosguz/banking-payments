import { spawn, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  existsSync,
  openSync,
  closeSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const API_DIR = join(ROOT, 'banking-payments-api');
const WEB_DIR = join(ROOT, 'banking-payments-web');
const RUNTIME_DIR = join(ROOT, '.runtime');
const LOCK_DIR = join(RUNTIME_DIR, 'local.lock');
const STOP_FILE = join(LOCK_DIR, 'stop.request');

const API_PORT = process.env.SERVER_PORT || '8080';
const WEB_PORT = process.env.WEB_PORT || '4200';

const API_URL = `http://127.0.0.1:${API_PORT}`;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;

const WINDOWS = process.platform === 'win32';
const processes = [];

let stopping = false;
let failure = null;

function info(message) {
  console.log(`[INFO] ${message}`);
}

function startProcess(name, command, args, cwd) {
  const logFile = join(RUNTIME_DIR, `${name}.log`);
  const fd = openSync(logFile, 'w');

  let child;

  try {
    child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: ['ignore', fd, fd],
      shell: false,
      detached: !WINDOWS,
      windowsHide: true,
    });
  } finally {
    closeSync(fd);
  }

  processes.push({ name, child });

  child.on('error', (error) => {
    failure = `${name}: ${error.message}`;
  });

  child.on('exit', (code, signal) => {
    if (!stopping) {
      failure = `${name} exited: ${code ?? signal}`;
    }
  });

  info(`${name} started. PID: ${child.pid}`);
  info(`Log: ${logFile}`);

  return child;
}

function checkState() {
  if (existsSync(STOP_FILE)) {
    stopping = true;
  }

  if (stopping) {
    throw new Error('Shutdown requested');
  }

  if (failure) {
    throw new Error(failure);
  }
}

async function waitUntilReady(name, url, predicate, timeout = 120000) {
  const deadline = Date.now() + timeout;

  info(`Waiting for ${name}...`);

  while (Date.now() < deadline) {
    checkState();

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok && await predicate(response)) {
        checkState();
        console.log(`[OK] ${name} is ready`);
        return;
      }
    } catch {
      // Retry until the startup deadline is reached.
    }

    await delay(1000);
  }

  throw new Error(`${name} startup timeout`);
}

function stopProcess({ name, child }) {
  if (!child.pid) {
    return;
  }

  info(`Stopping ${name} (PID ${child.pid})...`);

  if (WINDOWS) {
    spawnSync(
      'taskkill.exe',
      ['/PID', String(child.pid), '/T', '/F'],
      { stdio: 'ignore', windowsHide: true }
    );
    return;
  }

  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch (error) {
    if (error.code !== 'ESRCH') {
      console.error(`[WARN] ${error.message}`);
    }
  }
}

async function shutdown() {
  stopping = true;

  for (const entry of [...processes].reverse()) {
    stopProcess(entry);
  }

  if (!WINDOWS) {
    await delay(3000);

    for (const { child } of processes) {
      if (!child.pid) {
        continue;
      }

      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') {
          console.error(`[WARN] ${error.message}`);
        }
      }
    }
  }

  rmSync(LOCK_DIR, { recursive: true, force: true });

  info('Local application shutdown completed.');
}

async function main() {
  mkdirSync(RUNTIME_DIR, { recursive: true });

  try {
    mkdirSync(LOCK_DIR);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error('Another local session exists. Check .runtime/local.lock');
    }

    throw error;
  }

  try {
    writeFileSync(
      join(LOCK_DIR, 'supervisor.pid'),
      String(process.pid)
    );

    process.on('SIGINT', () => {
      stopping = true;
    });

    process.on('SIGTERM', () => {
      stopping = true;
    });

    startProcess(
      'backend',
      'java',
      [
        '-Dfile.encoding=UTF-8',
        '-Duser.timezone=UTC',
        '-jar',
        join(API_DIR, 'target', 'banking-payments-api-1.0.0.jar'),
      ],
      API_DIR
    );

    await waitUntilReady(
      'Backend',
      `${API_URL}/actuator/health`,
      async (response) => {
        const body = await response.json();
        return body.status === 'UP';
      }
    );

    startProcess(
      'frontend',
      process.execPath,
      [
        join(WEB_DIR, 'node_modules', '@angular', 'cli', 'bin', 'ng.js'),
        'serve',
        '--host',
        '127.0.0.1',
        '--port',
        WEB_PORT,
      ],
      WEB_DIR
    );

    await waitUntilReady(
      'Frontend',
      WEB_URL,
      async () => true
    );

    console.log('');
    console.log('========================================');
    console.log(' Banking Payments - Running');
    console.log('========================================');
    console.log(`Frontend: ${WEB_URL}`);
    console.log(`Backend:  ${API_URL}`);
    console.log(`Logs:     ${RUNTIME_DIR}`);
    console.log('Press Ctrl+C to stop the application.');
    console.log('========================================');

    while (!stopping && !existsSync(STOP_FILE)) {
      checkState();
      await delay(500);
    }
  } catch (error) {
    if (!stopping) {
      console.error(`[ERROR] ${error.message}`);
      process.exitCode = 1;
    }
  } finally {
    await shutdown();
  }
}

main().catch((error) => {
  console.error(`[ERROR] ${error.message}`);
  process.exitCode = 1;
});