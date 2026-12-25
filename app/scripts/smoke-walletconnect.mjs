import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Core} from '@walletconnect/core';
import {SignClient} from '@walletconnect/sign-client';
import {Account,Keypair,Networks,Operation,TransactionBuilder,BASE_FEE} from '@stellar/stellar-sdk';
import {namespaces, testnetAddress, signingRequest, varialSigningLink, CHAIN, SIGN_METHOD} from '../src/wc-policy.ts';
import {verifySignedTransaction} from '../src/signature.ts';

const projectId=process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || process.env.VITE_WALLETCONNECT_PROJECT_ID;
assert.match(projectId??'',/^[a-f0-9]{32}$/);
const run=randomUUID();
const metadata={name:'Milestone test-only signing smoke',description:'Disposable testnet session, no broadcast',url:'https://stellar-milestone-escrow-kappa.vercel.app',icons:['https://stellar-milestone-escrow-kappa.vercel.app/icon.svg']};
const peer=async(label)=>SignClient.init({core:new Core({projectId,customStoragePrefix:run+'-'+label,logger:'error'}),metadata,logger:'error'});
const walletKey=Keypair.random(),address=walletKey.publicKey();
let dapp, wallet, session;
const timeout=setTimeout(()=>{console.error('Test-only WalletConnect signing smoke timed out');process.exit(1)},85000);
try{
 [dapp,wallet]=await Promise.all([peer('dapp'),peer('wallet')]);
 wallet.once('session_proposal',async event=>{
  try{
   assert.deepEqual(event.params.optionalNamespaces.stellar.chains,[CHAIN]);
   await wallet.approve({id:event.id,namespaces:{stellar:{accounts:[CHAIN+':'+address],chains:[CHAIN],methods:[SIGN_METHOD],events:[]}}});
  }catch{process.exit(1)}
 });
 const {uri,approval}=await dapp.connect({optionalNamespaces:namespaces()});
 await wallet.core.pairing.pair({uri});
 session=await approval();
 assert.equal(testnetAddress(session),address);
 const tx=new TransactionBuilder(new Account(address,'0'),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET}).addOperation(Operation.setOptions({homeDomain:'example.org'})).setTimeout(300).build();
 const xdr=tx.toXDR();
 let handoff=false,received=false;
 dapp.on('session_request_sent',evt=>{
  if(evt.topic!==session.topic||evt.request.params.xdr!==xdr)return;
  handoff=Boolean(varialSigningLink(evt.id,evt.topic));
 });
 wallet.once('session_request',async evt=>{
   try{
    assert.equal(evt.params.chainId,CHAIN);
    assert.equal(evt.params.request.method,SIGN_METHOD);
    assert.equal(evt.params.request.params.xdr,xdr);
    received=true;
    const signed=TransactionBuilder.fromXDR(evt.params.request.params.xdr,Networks.TESTNET);
    signed.sign(walletKey);
    await wallet.respond({topic:evt.topic,response:{id:evt.id,jsonrpc:'2.0',result:{signedXDR:signed.toXDR()}}});
   }catch{process.exit(1)}
 });
 const signed=await dapp.request({topic:session.topic,...signingRequest(xdr)});
 assert.ok(handoff,'signature handoff was generated for the dispatched request');
 assert.ok(received,'disposable wallet received the signature request');
 verifySignedTransaction(tx,signed.signedXDR,address);
 console.log('PASS: request dispatched, native handoff generated, disposable wallet signed, exact testnet signature verified. No broadcast.');
}catch(e){console.error('Smoke failure:',e?.message?.replace(/https?:\/\/\S+|wc:\S+/g,'[redacted]'));process.exitCode=1}
finally{
 clearTimeout(timeout);
 if(session&&dapp)await dapp.disconnect({topic:session.topic,reason:{code:6000,message:'Smoke complete'}}).catch(()=>{});
 await Promise.allSettled([dapp?.core.relayer.transportClose(),wallet?.core.relayer.transportClose()]);
}
process.exit(process.exitCode??0);
