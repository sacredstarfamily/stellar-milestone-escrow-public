import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair} from '@stellar/stellar-sdk';
import {CHAIN,SIGN_METHOD,namespaces,testnetAddress,signingRequest,varialSigningLink} from '../src/wc-policy.ts';
const a=Keypair.random().publicKey(),b=Keypair.random().publicKey();
const session=(accounts=[CHAIN+':'+a],methods=[SIGN_METHOD],expiry=200)=>({expiry,namespaces:{stellar:{accounts,methods}}});
test('proposes only Stellar Testnet and sign-only, not sign-and-submit',()=>{
 assert.deepEqual(namespaces(),{stellar:{chains:['stellar:testnet'],methods:['stellar_signXDR'],events:[]}});
 assert.deepEqual(signingRequest('prepared'),{chainId:'stellar:testnet',request:{method:'stellar_signXDR',params:{xdr:'prepared'}}});
});
test('accepts precisely one valid testnet account and rejects wrong network, expiry, and method',()=>{
 assert.equal(testnetAddress(session(),100),a);
 assert.throws(()=>testnetAddress(session(['stellar:pubnet:'+a]),100),/exactly one/);
 assert.throws(()=>testnetAddress(session([CHAIN+':'+a,CHAIN+':'+b]),100),/exactly one/);
 assert.throws(()=>testnetAddress(session([CHAIN+':bad']),100),/exactly one/);
 assert.throws(()=>testnetAddress(session(undefined,['stellar_signAndSubmitXDR']),100),/did not approve/);
 assert.throws(()=>testnetAddress(session(undefined,undefined,99),100),/expired/);
});

test('native signature handoff is scoped to an existing valid request, never a pairing',()=>{
 const topic='a'.repeat(64);
 assert.equal(varialSigningLink(123,topic),`freighterwallet://wc?requestId=123&sessionTopic=${topic}`);
 assert.equal(varialSigningLink(0,topic),undefined);
 assert.equal(varialSigningLink(123,'wc:malicious'),undefined);
 assert.equal(varialSigningLink(1.2,topic),undefined);
});
