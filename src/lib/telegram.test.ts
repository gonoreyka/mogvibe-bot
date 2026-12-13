import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { fetchBootstrap, setApiInitData } from './api';
import { initTelegramWebApp } from './telegram';

const launchData = 'user=%7B%22id%22%3A123%7D&start_param=a%2Bb&hash=test';
const launchHash = '#' + new URLSearchParams({ tgWebAppData: launchData, tgWebAppVersion: '9.6' });

function setLaunchWindow(t: TestContext, hash: string, telegram?: Window['Telegram']) {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { hash }, Telegram: telegram },
  });
  t.after(() => {
    if (previousWindow) {
      Object.defineProperty(globalThis, 'window', previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
    setApiInitData('');
  });
}

test('sends the unchanged launch payload to bootstrap if Telegram SDK is unavailable', async (t) => {
  setLaunchWindow(t, launchHash);
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  const telegram = initTelegramWebApp();

  assert.equal(telegram.initData, launchData);
  assert.equal(telegram.tgUser, null);
  setApiInitData(telegram.initData);
  await fetchBootstrap();

  const [[url, options]] = request.mock.calls.map(({ arguments: args }) => args);
  assert.equal(url, '/api/bootstrap');
  assert.equal(new Headers(options?.headers).get('X-Telegram-Init-Data'), launchData);
});

test('prefers the Telegram SDK payload and signals that the app is ready', (t) => {
  const ready = t.mock.fn();
  const expand = t.mock.fn();
  const user = { id: 234, first_name: 'Test' };
  setLaunchWindow(t, launchHash, {
    WebApp: { initData: 'hash=from-sdk', initDataUnsafe: { user }, ready, expand },
  });

  assert.deepEqual(initTelegramWebApp(), { isTelegram: true, initData: 'hash=from-sdk', tgUser: user });
  assert.equal(ready.mock.callCount(), 1);
  assert.equal(expand.mock.callCount(), 1);
});

test('ordinary browser links do not produce Telegram identity or authentication data', (t) => {
  setLaunchWindow(t, '#profile?user=123');
  assert.deepEqual(initTelegramWebApp(), { isTelegram: false, initData: '', tgUser: null });
});
