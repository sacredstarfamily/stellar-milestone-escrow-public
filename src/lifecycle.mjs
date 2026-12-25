// Pure reference model only. No signature validation, ledger, or token transfer.
function requireRule(condition, reason) {
  if (!condition) throw new Error(reason);
}

export function fund({ id, payer, payee, amount, deadline }, actor, now) {
  requireRule(typeof id === 'string' && id.length > 0, 'Invalid ID');
  requireRule(typeof payer === 'string' && payer && typeof payee === 'string' && payee && payer !== payee, 'Invalid parties');
  requireRule(actor === payer, 'Payer authorization required');
  requireRule(typeof amount === 'bigint' && amount > 0n, 'Positive integer units required');
  requireRule(Number.isSafeInteger(now) && now >= 0 && Number.isSafeInteger(deadline) && deadline > now, 'Invalid deadline');
  return Object.freeze({ id, payer, payee, amount, deadline, state: 'Funded' });
}

export function transition(record, action, actors, now) {
  requireRule(Array.isArray(actors), 'Actor list required');
  requireRule(Number.isSafeInteger(now) && now >= 0, 'Invalid ledger time');
  const authorized = actor => actors.includes(actor);
  const { state, payer, payee, deadline } = record;
  let next;
  switch (action) {
    case 'submit':
      requireRule(state === 'Funded' && now < deadline && authorized(payee), 'Cannot submit');
      next = 'Submitted';
      break;
    case 'release':
      requireRule(state === 'Submitted' && authorized(payer), 'Cannot release');
      next = 'Released';
      break;
    case 'refundExpired':
      requireRule(state === 'Funded' && now >= deadline && authorized(payer), 'Cannot refund');
      next = 'Refunded';
      break;
    case 'cancelMutual':
      requireRule((state === 'Funded' || state === 'Submitted') && authorized(payer) && authorized(payee), 'Cannot cancel');
      next = 'Refunded';
      break;
    default:
      throw new Error('Unknown action');
  }
  return Object.freeze({ ...record, state: next });
}
