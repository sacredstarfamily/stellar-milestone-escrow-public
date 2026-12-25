import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair} from '@stellar/stellar-sdk';
import {readProfile,saveProfile,makeProfile} from '../src/profile.ts';
const a=Keypair.random().publicKey(),b=Keypair.random().publicKey();
test('a local profile is keyed to its connected testnet wallet, not shared with another wallet',()=>{
 const state=new Map();const storage={getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v)};
 assert.equal(readProfile(storage,a),null);
 assert.deepEqual(saveProfile(storage,a,' Alex ','contractor'),{address:a,displayName:'Alex',role:'contractor'});
 assert.equal(readProfile(storage,b),null);
 assert.deepEqual(readProfile(storage,a),{address:a,displayName:'Alex',role:'contractor'});
 saveProfile(storage,b,'Blair','customer');
 assert.equal(readProfile(storage,a).role,'contractor');
});
test('rejects invalid profile metadata and addresses; never grants on-chain authority',()=>{
 assert.throws(()=>makeProfile('not-a-wallet','name','both'));
 assert.throws(()=>makeProfile(a,'','both'));
 assert.throws(()=>makeProfile(a,'name','admin'));
 assert.equal(readProfile({getItem:()=>JSON.stringify({address:b,displayName:'Bad',role:'both'})},a),null);
});
