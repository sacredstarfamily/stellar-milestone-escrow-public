import {StrKey} from '@stellar/stellar-sdk';
export const ROLES=['contractor','customer','both'] as const;
export type ProfileRole=typeof ROLES[number];
export type WalletProfile={address:string;displayName:string;role:ProfileRole};
type StorageLike={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
function key(address:string){
 if(!StrKey.isValidEd25519PublicKey(address))throw Error('Connect a valid Stellar wallet first.');
 return 'milestone:profile:testnet:'+address;
}
export function makeProfile(address:string,displayName:string,role:string):WalletProfile {
 key(address);
 const name=displayName.trim();
 if(!name||name.length>64)throw Error('Enter a display name from 1 to 64 characters.');
 if(!ROLES.includes(role as ProfileRole))throw Error('Choose Contractor, Customer, or Both.');
 return {address,displayName:name,role:role as ProfileRole};
}
export function readProfile(storage:StorageLike,address:string):WalletProfile|null {
 try{
  const raw=storage.getItem(key(address));if(!raw)return null;
  const value=JSON.parse(raw);
  if(value.address!==address||typeof value.displayName!=='string'||typeof value.role!=='string')return null;
  return makeProfile(address,value.displayName,value.role);
 }catch{return null}
}
export function saveProfile(storage:StorageLike,address:string,name:string,role:string):WalletProfile {
 const profile=makeProfile(address,name,role);
 storage.setItem(key(address),JSON.stringify(profile));
 return profile;
}
