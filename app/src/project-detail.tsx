'use client';
import React,{useEffect,useState} from 'react';
import {CONTRACT_ID,type Milestone} from './network';
import {blankNotes,loadNotes,storeNotes,shareUrl,workflow,WORK_CHECKLIST} from './project-notes';

export function EscrowProgress({record}:{record:Milestone}){
 const steps=workflow(record.state);
 return <div className="milestone-progress">
 <ol aria-label="On-chain milestone progress">{steps.map((step,index)=><li key={step.name} className={step.complete?'step-complete':'step-waiting'} aria-current={step.current?'step':undefined}><span className="step-dot" aria-hidden="true">{step.complete?'✓':index+1}</span><span>{step.name}</span></li>)}</ol>
 <p className="hint">{record.state==='Funded'?'Next: contractor submits work before the deadline. An expired, unsubmitted milestone can be refunded by the customer.':record.state==='Submitted'?'Next: customer reviews the work and approves release. No unilateral refund after submission.':record.state==='Released'?'Payment released on Stellar Testnet.':'This milestone was refunded; no release is available.'}</p>
 </div>
}
export function ShareEscrow({record}:{record:Milestone}){
 const [url,setUrl]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{setUrl(shareUrl(window.location.origin,record.id));setStatus('')},[record.id]);
 return <div className="share-escrow"><button type="button" disabled={!url} onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus('Escrow link copied. Anyone with it can view the public testnet record.')}catch{setStatus('Select and copy the link below.')}}}>Copy escrow link</button>
 <label className="share-url">Read-only sharing link<input value={url} readOnly onFocus={e=>e.target.select()} /></label><p className="hint" role="status">{status||'Anyone with the link can read this public testnet record; only authorized wallet signatures can change it.'}</p></div>
}
export function ProjectNotesPanel({record,address}:{record:Milestone;address:string}){
 const id=record.id.toString();
 const [notes,setNotes]=useState(blankNotes),[status,setStatus]=useState('');
 useEffect(()=>{try{setNotes(loadNotes(window.localStorage,CONTRACT_ID,address,id));setStatus('')}catch{setNotes(blankNotes());setStatus('Local storage is unavailable.')}},[address,id]);
 return <section className="project-notes" aria-label="Local project notes"><small>YOUR WORKSPACE</small><h3>Job notes &amp; checklist</h3><p className="hint">Saved only in this browser, for this wallet and escrow. These notes aren't shared, on-chain, or proof of completion. Use fictional examples; don't enter personal information.</p>
 <form onSubmit={e=>{e.preventDefault();try{setNotes(storeNotes(window.localStorage,CONTRACT_ID,address,id,notes));setStatus('Notes saved on this device.')}catch{setStatus('Could not save notes on this device.')}}}>
 <label>Job or milestone title<input value={notes.title} maxLength={80} placeholder="Exterior repaint — final walkthrough" onChange={e=>{setNotes(n=>({...n,title:e.target.value}));setStatus('')}}/></label>
 <label>Scope / punch list<textarea rows={3} maxLength={1000} placeholder="Agreed work, inspection items, or reminders" value={notes.scope} onChange={e=>{setNotes(n=>({...n,scope:e.target.value}));setStatus('')}}/></label>
 {WORK_CHECKLIST.map((item,index)=><label key={item} className="check"><input type="checkbox" checked={notes.checklist[index]} onChange={e=>{setNotes(n=>({...n,checklist:n.checklist.map((v,i)=>i===index?e.target.checked:v)}));setStatus('')}}/>{item}</label>)}
 <button type="submit">Save local notes</button><p role="status" className="hint">{status}</p></form></section>
}
