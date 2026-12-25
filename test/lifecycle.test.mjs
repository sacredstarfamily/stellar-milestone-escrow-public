import test from 'node:test';
import assert from 'node:assert/strict';
import { fund, transition } from '../src/lifecycle.mjs';

const input = { id: 'demo-1', payer: 'alice', payee: 'bob', amount: 100_000_000n, deadline: 100 };
const funded = () => fund(input, 'alice', 1);
const submitted = () => transition(funded(), 'submit', ['bob'], 99);

test('fund, submit, release preserves terms and prevents a second payout', () => {
  const released = transition(submitted(), 'release', ['alice'], 101);
  assert.deepEqual(released, { ...input, state: 'Released' });
  assert.throws(() => transition(released, 'release', ['alice'], 102));
  assert.throws(() => transition(released, 'cancelMutual', ['alice', 'bob'], 102));
});

test('rejects invalid funding terms', () => {
  for (const bad of [{ amount: 0n }, { amount: -1n }, { amount: 10.5 }, { payer: 'bob' }, { deadline: 1 }, { id: '' }]) {
    assert.throws(() => fund({ ...input, ...bad }, 'alice', 1));
  }
  assert.throws(() => fund(input, 'mallory', 1));
});

test('only contractor can submit before expiration and only customer can release', () => {
  assert.throws(() => transition(funded(), 'submit', ['alice'], 10));
  assert.throws(() => transition(funded(), 'submit', ['bob'], 100));
  assert.throws(() => transition(funded(), 'release', ['alice'], 10));
  assert.throws(() => transition(submitted(), 'release', ['bob'], 99));
});

test('expired unsubmitted milestone refunds only to customer; no refund after submission', () => {
  assert.throws(() => transition(funded(), 'refundExpired', ['alice'], 99));
  assert.throws(() => transition(funded(), 'refundExpired', ['mallory'], 100));
  assert.throws(() => transition(submitted(), 'refundExpired', ['alice'], 100));
  const refunded = transition(funded(), 'refundExpired', ['alice'], 100);
  assert.equal(refunded.state, 'Refunded');
  assert.throws(() => transition(refunded, 'refundExpired', ['alice'], 101));
  assert.throws(() => transition(refunded, 'submit', ['bob'], 101));
});

test('mutual cancellation requires both parties and works on pending milestone', () => {
  assert.throws(() => transition(submitted(), 'cancelMutual', ['alice'], 100));
  assert.throws(() => transition(submitted(), 'cancelMutual', ['bob'], 100));
  assert.equal(transition(submitted(), 'cancelMutual', ['bob', 'alice'], 100).state, 'Refunded');
  assert.equal(transition(funded(), 'cancelMutual', ['bob', 'alice'], 10).state, 'Refunded');
});
