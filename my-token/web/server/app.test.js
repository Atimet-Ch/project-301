import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { Wallet } from 'ethers';
import { createApp } from './app.js';

const origin = 'http://127.0.0.1:5173';
const wallet = Wallet.createRandom();
let server;
let url;

before(async () => {
  server = createApp({ origins: [origin] }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function post(path, body, cookie = '', requestOrigin = origin) {
  return fetch(`${url}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: requestOrigin, Cookie: cookie },
    body: JSON.stringify(body)
  });
}

async function challenge() {
  const response = await post('challenge', { address: wallet.address });
  assert.equal(response.status, 200);
  return { message: (await response.json()).message, cookie: response.headers.get('set-cookie').split(';')[0] };
}

test('one-time challenge verifies the wallet and supports session logout', async () => {
  const { message, cookie } = await challenge();
  const signature = await wallet.signMessage(message);
  const response = await post('verify', { signature }, cookie);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).address, wallet.address);
  const sessionCookie = response.headers.get('set-cookie').match(/skb_session=[^;]+/)[0];
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
  const session = await fetch(`${url}/api/session`, { headers: { Cookie: sessionCookie } });
  assert.equal((await session.json()).address, wallet.address);
  assert.equal((await post('verify', { signature }, cookie)).status, 400);
  assert.equal((await post('logout', {}, sessionCookie)).status, 204);
  assert.equal((await fetch(`${url}/api/session`, { headers: { Cookie: sessionCookie } })).status, 401);
});

test('rejects invalid addresses, wrong signatures, and foreign origins', async () => {
  assert.equal((await post('challenge', { address: 'invalid' })).status, 400);
  assert.equal((await post('challenge', { address: wallet.address }, '', 'https://other.example')).status, 403);
  const { message, cookie } = await challenge();
  const signature = await Wallet.createRandom().signMessage(message);
  assert.equal((await post('verify', { signature }, cookie)).status, 401);
  assert.equal((await post('verify', { signature: await wallet.signMessage(message) }, cookie)).status, 400);
});
