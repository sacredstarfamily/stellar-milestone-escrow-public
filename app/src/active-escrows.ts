import {Address, StrKey, nativeToScVal, scValToNative, xdr, type rpc} from '@stellar/stellar-sdk';
import {decodeMilestone,type Milestone} from './model';

export type EscrowRole='contractor'|'customer'|'both';
export type ActivePage={items:Milestone[];nextCursor:bigint|null;unavailable:number;scanned:number};
const PAGE_SIZE=50;
const MAX_ID=18446744073709551615n;

export function activeForAddress(record:Milestone,address:string,role:EscrowRole):boolean{
 if(record.state!=='Funded'&&record.state!=='Submitted')return false;
 return (role!=='contractor'&&record.payer===address)||(role!=='customer'&&record.payee===address);
}
export function scanIds(from:bigint,size=PAGE_SIZE){
 if(from<0n||from>MAX_ID||!Number.isSafeInteger(size)||size<1||size>PAGE_SIZE)throw Error('Invalid escrow scan range.');
 const ids:bigint[]=[];let cursor=from;
 while(cursor>0n&&ids.length<size){ids.push(cursor);cursor--}
 return {ids,nextCursor:cursor>0n?cursor:null};
}
export function milestoneLedgerKey(contractId:string,id:bigint){
 return xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
  contract:new Address(contractId).toScAddress(),
  key:xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Milestone'),nativeToScVal(id,{type:'u64'})]),
  durability:xdr.ContractDataDurability.persistent,
 }));
}
export function nextMilestoneId(instance:xdr.ScContractInstance):bigint{
 // Rust enum Key::NextId is encoded as a one-element symbol vector.
 const counter=instance.storage?.find(entry=>{
  const key=scValToNative(entry.key);
  return Array.isArray(key)&&key.length===1&&key[0]==='NextId';
 });
 if(!counter)throw Error('The deployed escrow contract has no milestone counter.');
 const value=scValToNative(counter.val);
 if(typeof value!=='bigint'||value<1n||value>MAX_ID)throw Error('Invalid milestone counter returned by Testnet.');
 return value;
}
export async function readActiveEscrowsPage(
 server:Pick<rpc.Server,'getNetwork'|'getContractInstance'|'getLedgerEntries'>,
 contractId:string,address:string,role:EscrowRole,cursor?:bigint,
):Promise<ActivePage>{
 if(!StrKey.isValidEd25519PublicKey(address))throw Error('Connect a valid Stellar Testnet wallet first.');
 if(!StrKey.isValidContract(contractId))throw Error('Escrow contract unavailable.');
 const net=await server.getNetwork();
 if(net.passphrase!=='Test SDF Network ; September 2015')throw Error('Escrow reads must use Stellar Testnet.');
 const start=cursor??(nextMilestoneId(await server.getContractInstance(contractId))-1n);
 const {ids,nextCursor}=scanIds(start);
 if(!ids.length)return {items:[],nextCursor:null,unavailable:0,scanned:0};
 const keys=ids.map(id=>milestoneLedgerKey(contractId,id));
 const response=await server.getLedgerEntries(...keys);
 const expected=new Set(ids.map(String)),seen=new Set<string>();
 const records:Milestone[]=[];
 for(const entry of response.entries){
  if(entry.val.type!=='contractData')continue;
  try {
   const record=decodeMilestone(scValToNative(entry.val.value.val));
   const id=String(record.id);
   if(!expected.has(id)||seen.has(id)||!StrKey.isValidEd25519PublicKey(record.payer)||!StrKey.isValidEd25519PublicKey(record.payee)||record.amount<=0n)continue;
   seen.add(id);
   if(activeForAddress(record,address,role))records.push(record);
  }catch{/* Explicitly count unknown or archived records as unavailable. */}
 }
 records.sort((a,b)=>a.id>b.id?-1:a.id<b.id?1:0);
 return {items:records,nextCursor,unavailable:ids.length-seen.size,scanned:ids.length};
}
