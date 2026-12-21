import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, connect } from 'node:net';
import test from 'node:test';
import { deviceIP, forwardMetro, qrPicture } from './tailscale.mjs';

test('адрес компьютера выбирается из Tailscale, даже если IPv6 указан первым', () => {
  const state = { BackendState: 'Running', Self: { Online: true }, TailscaleIPs: ['fd7a::1', '100.70.80.90'] };
  assert.equal(deviceIP(state), '100.70.80.90');
  assert.throws(() => deviceIP({ ...state, BackendState: 'NeedsLogin' }));
  assert.throws(() => deviceIP({ ...state, Self: { Online: false } }));
  for (const ip of ['100.63.0.1', '100.128.0.1', '127.0.0.1', '0.0.0.0', '192.168.1.1', 'invalid']) {
    assert.throws(() => deviceIP({ ...state, TailscaleIPs: [ip] }));
  }
});

test('TCP-соединение с Metro работает в обе стороны на указанном интерфейсе', async t => {
  const backend = createServer(socket => socket.pipe(socket));
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  t.after(() => backend.close());
  const proxy = await forwardMetro('127.0.0.1', 0, backend.address().port);
  t.after(() => proxy.close());
  assert.equal(proxy.address().address, '127.0.0.1');
  const client = connect(proxy.address().port, '127.0.0.1');
  t.after(() => client.destroy());
  client.write('Metro');
  const [data] = await once(client, 'data', { signal: AbortSignal.timeout(3000) });
  assert.equal(data.toString(), 'Metro');
});

test('у QR-кода есть белая рамка в четыре модуля', () => {
  const { svg } = qrPicture([1, 0, 0, 1]);
  assert.match(svg, /viewBox="0 0 10 10"/);
  assert.match(svg, /M4 4h1v1h-1zM5 5h1v1h-1z/);
});
