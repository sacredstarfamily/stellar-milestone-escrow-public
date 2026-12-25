import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,StrKey} from '@stellar/stellar-sdk';
import {blankNotes,loadNotes,storeNotes,readSharedId,shareUrl,workflow} from '../src/project-notes.ts';
const contract=StrKey.encodeContract(Buffer.alloc(32,1)), otherContract=StrKey.encodeContract(Buffer.alloc(32,2));
const a=Keypair.random().publicKey(), b=Keypair.random().publicKey();
test('local notes are isolated by wallet, milestone and contract',()=>{
 const map=new Map(), storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
 const value={title:' Repaint ',scope:'Final inspection',checklist:[true,false,false]};
 storeNotes(storage,contract,a,'1',value);
 assert.deepEqual(loadNotes(storage,contract,a,'1'),{...value,title:'Repaint'});
 for(const [c,w,id] of [[contract,b,'1'],[contract,a,'2'],[otherContract,a,'1']])assert.deepEqual(loadNotes(storage,c,w,id),blankNotes());
 assert.throws(()=>storeNotes(storage,contract,a,'1',{...value,scope:'x'.repeat(1001)}));
 assert.throws(()=>storeNotes(storage,contract,a,'1',{...value,checklist:[true]}));
});
test('shared URL contains only validated public milestone id',()=>{
 assert.equal(readSharedId('?milestone=0002'),'2');assert.equal(readSharedId(''),null);
 for(const query of ['?milestone=0','?milestone=18446744073709551616','?milestone=1&milestone=2','?milestone=javascript:alert(1)'])assert.throws(()=>readSharedId(query));
 assert.equal(shareUrl('https://example.com',2n),'https://example.com/?milestone=2#escrow-lookup');
});
test('progress does not mark refunded milestone as submitted or released',()=>{
 assert.deepEqual(workflow('Refunded').map(s=>[s.name,s.complete,s.current]),[['Funded',true,false],['Work submitted',false,false],['Refunded',true,true]]);
 assert.deepEqual(workflow('Released').map(s=>s.complete),[true,true,true]);
 assert.deepEqual(workflow('Funded').map(s=>s.complete),[true,false,false]);
 assert.deepEqual(workflow('Submitted').map(s=>s.current),[false,true,false]);
});
