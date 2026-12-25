import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,xdr,nativeToScVal,scValToNative} from '@stellar/stellar-sdk';
import {activeForAddress,scanIds,milestoneLedgerKey,readActiveEscrowsPage} from '../src/active-escrows.ts';
const payer=Keypair.random().publicKey(),payee=Keypair.random().publicKey(),other=Keypair.random().publicKey();
const contract='CAEOYRHNVFKNDF4SJWUGOBIXGLTFBLRE7L44IHIXKFWMVZCNNL7474KN';
const r={id:1n,payer,payee,amount:10000000n,deadline:1n,state:'Funded'};
test('active filtering is specific to the connected wallet and its payer or payee role',()=>{
 assert.equal(activeForAddress(r,payer,'customer'),true);
 assert.equal(activeForAddress(r,payee,'contractor'),true);
 assert.equal(activeForAddress(r,payer,'contractor'),false);
 assert.equal(activeForAddress(r,payee,'customer'),false);
 assert.equal(activeForAddress(r,other,'both'),false);
 assert.equal(activeForAddress({...r,state:'Submitted'},payee,'both'),true);
 assert.equal(activeForAddress({...r,state:'Released'},payer,'customer'),false);
 assert.equal(activeForAddress({...r,state:'Refunded'},payee,'contractor'),false);
});
test('escrow scanning is bounded and paginates older IDs without gaps or overlap',()=>{
 const first=scanIds(52n);
 assert.equal(first.ids.length,50);assert.equal(first.ids[0],52n);assert.equal(first.ids.at(-1),3n);assert.equal(first.nextCursor,2n);
 assert.deepEqual(scanIds(first.nextCursor),{ids:[2n,1n],nextCursor:null});
 assert.deepEqual(scanIds(0n),{ids:[],nextCursor:null});
 assert.throws(()=>scanIds(55n,51));assert.throws(()=>scanIds(-1n));
 assert.deepEqual(scValToNative(milestoneLedgerKey(contract,12n).value.key),['Milestone',12n]);
});
test('read-only network pagination filters role and flags unavailable records',async()=>{
 const instance={storage:[{key:xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('NextId')]),val:nativeToScVal(4n,{type:'u64'})}]};
 function entry(id,state,customer,contractor){
  const fields={id:nativeToScVal(id,{type:'u64'}),payer:nativeToScVal(customer,{type:'address'}),payee:nativeToScVal(contractor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),deadline:nativeToScVal(1n,{type:'u64'}),state:xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(state)])};
  return {val:{type:'contractData',value:{val:xdr.ScVal.scvMap(Object.entries(fields).map(([key,val])=>new xdr.ScMapEntry({key:xdr.ScVal.scvSymbol(key),val})))}}};
 }
 const server={getNetwork:async()=>({passphrase:'Test SDF Network ; September 2015'}),getContractInstance:async()=>instance,getLedgerEntries:async(...keys)=>{assert.equal(keys.length,3);return{entries:[entry(1n,'Released',payer,payee),entry(2n,'Submitted',payer,payee)]}}};
 const customer=await readActiveEscrowsPage(server,contract,payer,'customer');
 assert.deepEqual(customer.items.map(x=>x.id),[2n]);assert.equal(customer.unavailable,1);
 const contractor=await readActiveEscrowsPage(server,contract,payee,'contractor');
 assert.deepEqual(contractor.items.map(x=>x.id),[2n]);
 assert.equal((await readActiveEscrowsPage(server,contract,payee,'customer')).items.length,0);
 await assert.rejects(()=>readActiveEscrowsPage({...server,getNetwork:async()=>({passphrase:'wrong'})},contract,payer,'customer'),/Testnet/);
});
