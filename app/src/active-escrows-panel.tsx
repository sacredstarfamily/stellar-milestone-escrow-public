'use client';
import React,{useEffect,useRef,useState} from 'react';
import {CONTRACT_ID,server,formatAmount,type Milestone} from './network';
import {RevealSection} from './scroll-motion';
import {readActiveEscrowsPage,type ActivePage,type EscrowRole} from './active-escrows';
const empty:ActivePage={items:[],nextCursor:null,unavailable:0,scanned:0};
function short(a:string){return a.length>20?a.slice(0,8)+'…'+a.slice(-6):a}

export default function ActiveEscrowsPanel({address,role,onOpen,busy}:{address:string;role:EscrowRole;onOpen:(record:Milestone)=>void;busy:boolean}){
 const [page,setPage]=useState<ActivePage>(empty),[loading,setLoading]=useState(true),[error,setError]=useState(''),[checked,setChecked]=useState(false);
 const generation=useRef(0);
 const read=async(cursor?:bigint)=>{
  const current=++generation.current;
  setLoading(true);setError('');
  if(cursor===undefined){setChecked(false);setPage(empty)}
  try{
   const result=await readActiveEscrowsPage(server,CONTRACT_ID,address,role,cursor);
   if(generation.current!==current)return;
   setPage(previous=>cursor===undefined?result:{...result,items:[...previous.items,...result.items],unavailable:previous.unavailable+result.unavailable,scanned:previous.scanned+result.scanned});
   setChecked(true);
  }catch(e){if(generation.current===current)setError(e instanceof Error?e.message:'Could not load on-chain escrows. Try refreshing.')}
  finally{if(generation.current===current)setLoading(false)}
 };
 useEffect(()=>{void read();return()=>{generation.current++}},[address,role]);
 return <RevealSection className="card active-escrows" label="Active escrows">
 <div className="section-top"><div><small>LIVE STELLAR TESTNET</small><h2>My active escrows</h2></div><button type="button" disabled={loading||busy} onClick={()=>void read()}>Refresh</button></div>
 <p className="hint">Matching your connected wallet as {role==='contractor'?'contractor':role==='customer'?'customer':'payer or contractor'}. Funded and Submitted escrows remain active until released or refunded.</p>
 {loading&&<p role="status">{page.scanned?'Checking older escrows…':'Checking the contract for your escrows…'}</p>}
 {error&&<p role="alert" className="warning">{error}</p>}
 {page.items.length>0&&<div className="escrow-list">{page.items.map(record=>{
  const isCustomer=record.payer===address;
  return <article className="escrow-row" key={record.id.toString()}>
  <div><strong>#{record.id.toString()} · {formatAmount(record.amount)} test XLM</strong><p>{isCustomer?'Contractor':'Customer'}: <code title={isCustomer?record.payee:record.payer}>{short(isCustomer?record.payee:record.payer)}</code></p><p>Deadline: {new Date(Number(record.deadline)*1000).toLocaleString()}</p></div>
  <div className="escrow-row-action"><span className="state">{record.state}</span><button type="button" disabled={busy} onClick={()=>onOpen(record)}>View escrow #{record.id.toString()}</button></div>
  </article>
 })}</div>}
 {checked&&!loading&&!error&&!page.items.length&&<p className="empty">{page.nextCursor?'No active escrows in the records checked so far. Load older records to continue.':page.unavailable?'No matching active escrow found in available records; some records are unavailable.':'No active escrows for this wallet.'}</p>}
 {page.unavailable>0&&<p className="hint">Some contract records could not be read ({page.unavailable}). They may have expired or been archived; this list may be incomplete.</p>}
 {page.nextCursor!==null&&<button type="button" disabled={loading||busy} onClick={()=>void read(page.nextCursor!)}>Load older escrows</button>}
 {checked&&<p className="hint" role="status">Checked {page.scanned} on-chain record{page.scanned===1?'':'s'}{page.nextCursor!==null?' · more records available':''}.</p>}
 </RevealSection>
}
