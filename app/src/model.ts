export type Milestone = { id: bigint; payer: string; payee: string; amount: bigint; deadline: bigint; state: 'Funded'|'Submitted'|'Released'|'Refunded' };

export function parseAmount(value: string) {
  const s = value.trim();
  if (!/^\d{1,12}(\.\d{1,7})?$/.test(s)) throw Error('Enter a positive XLM amount with up to seven decimal places.');
  const [whole, fraction=''] = s.split('.');
  const stroops = BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7,'0'));
  if (stroops <= 0n || stroops > 9223372036854775807n) throw Error('Amount out of range.');
  return stroops;
}
export function formatAmount(value: bigint) {
  return `${value / 10_000_000n}.${(value % 10_000_000n).toString().padStart(7,'0').replace(/0+$/,'') || '0'}`;
}
export function parseId(value: string) {
  if (!/^\d{1,20}$/.test(value)) throw Error('Enter a valid positive milestone ID.');
  const id = BigInt(value); if (id < 1n || id > 18446744073709551615n) throw Error('Milestone ID out of range.'); return id;
}

export function decodeMilestone(value: unknown): Milestone {
  const r = value as Record<string, unknown>;
  const raw = r.state;
  const state = Array.isArray(raw) ? String(raw[0]) : String(raw);
  if (!['Funded','Submitted','Released','Refunded'].includes(state)) throw Error('Unexpected state returned from contract.');
  return { id:BigInt(String(r.id)), payer:String(r.payer), payee:String(r.payee), amount:BigInt(String(r.amount)), deadline:BigInt(String(r.deadline)), state:state as Milestone['state'] };
}
