import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAmount,formatAmount,parseId,decodeMilestone} from '../src/model.ts';
test('amount conversion preserves exact stroops and rejects unsafe values',()=>{
 assert.equal(parseAmount('1.0000001'),10000001n);assert.equal(parseAmount('0.0000001'),1n);assert.equal(formatAmount(12345678n),'1.2345678');
 for(const invalid of ['0','-1','0.00000001','1e2','999999999999','NaN']) assert.throws(()=>parseAmount(invalid));
});
test('integer milestone IDs respect the u64 limit',()=>{
 assert.equal(parseId('18446744073709551615'),18446744073709551615n);for(const invalid of ['0','-1','1.1','18446744073709551616'])assert.throws(()=>parseId(invalid));
});
test('rejects unknown states and decodes a Soroban enum vector',()=>{
 const base={id:1n,payer:'G123',payee:'G456',amount:10000000n,deadline:123n,state:['Funded']};assert.equal(decodeMilestone(base).state,'Funded');assert.throws(()=>decodeMilestone({...base,state:['Invented']}));
});
