import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { api, download } from '../src/api.ts';

let previousWindow;
beforeEach(()=>{previousWindow=globalThis.window;globalThis.window=new EventTarget();});
afterEach(()=>{mock.restoreAll();if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;});

test('downloads trigger sign-in recovery when a session expires',async()=>{
  let expired=0;window.addEventListener('session-expired',()=>expired++);
  mock.method(globalThis,'fetch',async()=>Response.json({error:'Your session has ended.'},{status:401}));
  await assert.rejects(download('/export/inventory','inventory.xlsx'),/Your session has ended/);
  assert.equal(expired,1);
});

test('failed login and initial session checks do not trigger an expiry loop',async()=>{
  let expired=0;window.addEventListener('session-expired',()=>expired++);
  mock.method(globalThis,'fetch',async()=>Response.json({error:'Sign in required.'},{status:401}));
  await assert.rejects(api('/auth/login',{method:'POST'}));await assert.rejects(api('/auth/me'));
  assert.equal(expired,0);
});

test('API calls and downloads explain a local server connection failure',async()=>{
  mock.method(globalThis,'fetch',async()=>{throw new TypeError('fetch failed');});
  await assert.rejects(api('/workspace'),/Could not reach the local server/);
  await assert.rejects(download('/export/movements','movements.xlsx'),/Could not reach the local server/);
});

test('non-JSON download errors remain actionable and preserve request credentials',async()=>{
  mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'/api/export/inventory');assert.equal(options.credentials,'same-origin');
    return new Response('<html>Unavailable</html>',{status:503});
  });
  await assert.rejects(download('/export/inventory','inventory.xlsx'),/could not be completed/);
});
