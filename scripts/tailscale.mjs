import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect, createServer, isIPv4 } from 'node:net';
import { join } from 'node:path';

export function deviceIP(status) {
  if (status.BackendState !== 'Running' || status.Self?.Online === false) {
    throw new Error('Включите Tailscale на компьютере и войдите в свою сеть.');
  }
  const ip = status.TailscaleIPs?.find(isIPv4);
  const [a, b] = (ip || '').split('.').map(Number);
  if (a !== 100 || !(b >= 64 && b < 128)) {
    throw new Error('Tailscale не выдал компьютеру IPv4. Проверьте подключение.');
  }
  return ip;
}

export function tailscaleIP() {
  const installed = join(process.env.ProgramFiles || 'C:/Program Files', 'Tailscale', 'tailscale.exe');
  let status;
  try {
    status = execFileSync(existsSync(installed) ? installed : 'tailscale', ['status', '--json'],
      { encoding: 'utf8', timeout: 10000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error('Не удалось запустить tailscale status. Установите Tailscale, запустите его и войдите в аккаунт.');
  }
  return deviceIP(JSON.parse(status));
}

// Metro слушает только localhost. Пробрасываем TCP (включая WebSocket)
// исключительно на адрес компьютера в Tailscale, без открытия порта в домашней LAN.
export async function forwardMetro(host, port, localPort) {
  const server = createServer(client => {
    const metro = connect(localPort, '127.0.0.1');
    const close = () => { client.destroy(); metro.destroy(); };
    for (const socket of [client, metro]) {
      socket.on('error', close);
      socket.on('close', close);
    }
    client.pipe(metro).pipe(client);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  return server;
}

export function qrPicture(cells) {
  const n = Math.sqrt(cells.length);
  const dark = (x, y) => x >= 0 && x < n && y >= 0 && y < n && cells[y * n + x];
  const rows = [];
  let path = '';
  for (let y = -4; y < n + 4; y++) {
    let line = '';
    for (let x = -4; x < n + 4; x++) {
      if (dark(x, y)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
      line += dark(x, y) ? (dark(x, y + 1) ? ' ' : '▄') : (dark(x, y + 1) ? '▀' : '█');
    }
    if (y % 2 === 0) rows.push(line);
  }
  const side = n + 8;
  return {
    terminal: rows.join('\n'),
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 ' +
      side + ' ' + side + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
      path + '"/></svg>',
  };
}
