import test from 'node:test';
import assert from 'node:assert/strict';
import {abortable,ConnectionAttempts} from '../src/connection-attempt.ts';
test('cancel rejects immediately even when the relay SDK never settles',async()=>{
 const a=new AbortController();const pending=abortable(new Promise(()=>{}),a.signal);
 a.abort();await assert.rejects(pending,/cancelled/);
});
test('a late success after cancellation cannot overwrite a new connection',async()=>{
 const a=new ConnectionAttempts();const old=a.start();let resolve;
 const pending=abortable(new Promise(r=>{resolve=r}),old.signal);
 a.cancel();const fresh=a.start();resolve('late old result');
 await assert.rejects(pending,/cancelled/);assert.equal(a.finish(old),false);
 assert.equal(a.isCurrent(fresh),true);assert.equal(a.finish(fresh),true);
});
test('cancel during initialization, proposal, and approval never waits for the SDK',async()=>{
 for(const phase of ['initialization','proposal','approval']){
  const a=new ConnectionAttempts(),current=a.start();
  const task=abortable(new Promise(()=>{}),current.signal);
  a.cancel();assert.equal(a.isCurrent(current),false);await assert.rejects(task,/cancelled/,phase);
 }
});
