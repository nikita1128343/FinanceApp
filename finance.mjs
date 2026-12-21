import { execFileSync, execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { forwardMetro, qrPicture, tailscaleIP } from './scripts/tailscale.mjs';

process.chdir(import.meta.dirname);
const flags = process.argv.slice(2);
const python = join(process.cwd(), 'receipt-service/.venv/Scripts/python.exe');
const children = new Set();
const local = '127.0.0.1';
const metroPort = 18082;
const expoPort = 8082;
const apiPort = 5001;
let proxy;
let stopping = false;

function setup() {
  for (const cwd of ['backend', 'mobile']) {
    console.log('Установка зависимостей в ' + cwd);
    execSync('npm ci --no-audit --no-fund', { cwd, stdio: 'inherit' });
  }
  execSync('npm run build', { cwd: 'backend', stdio: 'inherit' });
  if (flags.includes('--ocr')) {
    const options = { cwd: 'receipt-service', stdio: 'inherit' };
    if (!existsSync(python)) execFileSync('py', ['-3.12', '-m', 'venv', '.venv'], options);
    execFileSync(python, ['-m', 'pip', 'install', 'torch==2.5.1', 'torchvision==0.20.1',
      '--index-url', 'https://download.pytorch.org/whl/cu121'], options);
    execFileSync(python, ['-m', 'pip', 'install', '-r', 'requirements.txt'], options);
    execFileSync(python, ['-c', 'import torch; assert torch.cuda.is_available(), "CUDA unavailable"'], options);
  }
  console.log('Готово. Запуск: node finance.mjs' + (flags.includes('--ocr') ? ' --ocr' : ''));
}

function localKey() {
  const path = '.local/remote.key';
  mkdirSync('.local', { recursive: true });
  if (!existsSync(path)) writeFileSync(path, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
  const key = readFileSync(path, 'utf8').trim();
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Проверьте файл ' + path);
  return key;
}

function stop(error) {
  if (stopping) return;
  stopping = true;
  if (error) console.error('\nFinanceApp: ' + error.message);
  proxy?.close();
  for (const child of children) child.kill();
  process.exit(error ? 1 : 0);
}

function launch(cwd, executable, args, env = {}) {
  const child = spawn(executable, args, {
    cwd, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true,
    env: { ...process.env, ...env },
  });
  children.add(child);
  child.once('error', stop);
  child.once('exit', code => {
    children.delete(child);
    if (!stopping) stop(new Error('Процесс ' + cwd + ' остановлен, код ' + code));
  });
}

function listening(port) {
  return new Promise(resolve => {
    const socket = connect(port, local);
    const finish = result => { socket.destroy(); resolve(result); };
    socket.setTimeout(1500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function checkPort(host, port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', err => reject(new Error(host + ':' + port + ' недоступен (' + err.code +
      '). Проверьте Tailscale и закройте предыдущий запуск FinanceApp.')));
    server.listen(port, host, () => server.close(resolve));
  });
}

async function waitFor(url, ok, seconds = 60, headers = {}) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000) });
      if (response.ok && ok(await response.json())) return;
    } catch { /* Процесс ещё запускается. */ }
    await sleep(700);
  }
  throw new Error('Нет ожидаемого ответа от ' + url + '. Проверьте журнал выше.');
}

async function start() {
  const test = flags.includes('--local');
  const host = test ? local : tailscaleIP();
  const api = 'http://' + host + ':' + apiPort;
  const expo = host + ':' + expoPort;
  if (!existsSync('mobile/node_modules/expo/bin/cli') || !existsSync('backend/dist/server.js')) {
    throw new Error('Сначала выполните node finance.mjs setup');
  }
  if (!await listening(27017)) {
    throw new Error('MongoDB не запущена на 127.0.0.1:27017. Проверьте службу MongoDB.');
  }
  for (const [ip, port] of [[host, apiPort], [host, expoPort], [local, metroPort]]) {
    await checkPort(ip, port);
  }
  if (flags.includes('--ocr')) {
    if (!await listening(8765)) {
      if (!existsSync(python)) throw new Error('Для чеков выполните node finance.mjs setup --ocr');
      console.log('Запускаю распознавание. При первом запуске будут скачаны модели.');
      launch('receipt-service', python, ['-X', 'utf8', '-m', 'uvicorn', 'main:app', '--host', local, '--port', '8765']);
    }
    await waitFor('http://127.0.0.1:8765/health', v => v.device === 'cuda', 300);
  }
  launch('backend', process.execPath, ['dist/server.js'], {
    FINANCE_HOST: host, PORT: String(apiPort), JWT_SECRET: localKey(),
    MONGO_URI: 'mongodb://127.0.0.1:27017/finance_receipt_demo',
  });
  await waitFor(api, v => v.message?.startsWith('Finance App API'));
  launch('mobile', process.execPath, ['node_modules/expo/bin/cli', 'start', '--go', '--localhost',
    '--port', String(metroPort)], {
    CI: '1', EXPO_NO_TELEMETRY: '1',
    EXPO_PUBLIC_API_URL: api, EXPO_PACKAGER_PROXY_URL: 'http://' + expo,
  });
  proxy = await forwardMetro(host, expoPort, metroPort);
  await waitFor('http://' + expo + '/', v => v.launchAsset?.url.startsWith('http://' + expo + '/'),
    90, { 'expo-platform': 'android', accept: 'application/expo+json' });
  console.log('\nПроверка API: ' + api + '/');
  if (test) {
    console.log('Локальная проверка без Tailscale: http://' + expo);
  } else {
    const { toQR } = createRequire(new URL('./mobile/package.json', import.meta.url))('toqr');
    const qr = qrPicture(toQR('exp://' + expo));
    writeFileSync('.local/phone.svg', qr.svg);
    console.log(qr.terminal + '\nExpo Go: exp://' + expo + '\nКопия QR-кода: .local/phone.svg');
  }
  console.log('FinanceApp готов. Оставьте это окно открытым. Остановка: Ctrl+C.');
}

try {
  if (flags.some(flag => !['setup', '--ocr', '--local'].includes(flag))) {
    throw new Error('Команды: node finance.mjs setup [--ocr] или node finance.mjs [--ocr] [--local]');
  }
  if (flags.includes('setup')) setup();
  else {
    process.on('SIGINT', () => stop());
    process.on('SIGTERM', () => stop());
    process.on('SIGHUP', () => stop());
    await start();
  }
} catch (error) {
  stop(error);
}
