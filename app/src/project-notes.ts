import {StrKey} from '@stellar/stellar-sdk';
import {parseId, type Milestone} from './model';

export const WORK_CHECKLIST = [
  'Agreed scope and payment confirmed',
  'Work completed and inspected',
  'Photos or completion evidence retained separately',
] as const;
export type ProjectNotes = {title:string; scope:string; checklist:boolean[]};
type StorageLike = Pick<Storage,'getItem'|'setItem'>;
export const blankNotes = ():ProjectNotes => ({title:'',scope:'',checklist:WORK_CHECKLIST.map(()=>false)});
function key(contract:string,address:string,id:string){
  if(!StrKey.isValidContract(contract)||!StrKey.isValidEd25519PublicKey(address)) throw Error('Connect a valid testnet wallet.');
  return 'milestone:notes:v1:testnet:'+contract+':'+address+':'+parseId(id).toString();
}
function validate(v:unknown):ProjectNotes {
  if(!v||typeof v!=='object')throw Error('Invalid project notes.');
  const {title,scope,checklist}=v as ProjectNotes;
  if(typeof title!=='string'||title.length>80||typeof scope!=='string'||scope.length>1000||
    !Array.isArray(checklist)||checklist.length!==WORK_CHECKLIST.length||checklist.some(x=>typeof x!=='boolean'))throw Error('Invalid project notes.');
  return {title:title.trim(),scope:scope.trim(),checklist:[...checklist]};
}
export function loadNotes(storage:StorageLike,contract:string,address:string,id:string):ProjectNotes{
  try{const raw=storage.getItem(key(contract,address,id));return raw?validate(JSON.parse(raw)):blankNotes()}catch{return blankNotes()}
}
export function storeNotes(storage:StorageLike,contract:string,address:string,id:string,notes:ProjectNotes):ProjectNotes{
  const value=validate(notes);storage.setItem(key(contract,address,id),JSON.stringify(value));return value;
}
export function readSharedId(search:string):string|null{
  const params=new URLSearchParams(search);
  if(!params.has('milestone'))return null;
  if(params.getAll('milestone').length!==1)throw Error('Invalid shared milestone link.');
  return parseId(params.get('milestone')??'').toString();
}
export function shareUrl(origin:string,id:bigint):string {
  const url=new URL('/',origin);url.searchParams.set('milestone',parseId(id.toString()).toString());url.hash='escrow-lookup';return url.toString();
}
export function workflow(state:Milestone['state']){
  return [
    {name:'Funded',complete:true,current:state==='Funded'},
    {name:'Work submitted',complete:state==='Submitted'||state==='Released',current:state==='Submitted'},
    {name:state==='Refunded'?'Refunded':'Released',complete:state==='Refunded'||state==='Released',current:state==='Refunded'||state==='Released'},
  ];
}
