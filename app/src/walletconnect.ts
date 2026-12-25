import type SignClient from '@walletconnect/sign-client';
import {within,type SigningProgress} from './wallet';
import {abortable} from './connection-attempt';
import {testnetAddress,namespaces,signingRequest,varialSigningLink,CHAIN,SIGN_METHOD} from './wc-policy';
import QRCode from 'qrcode';

export type Pairing={uri:string;qr:string};
let clientPromise:Promise<SignClient>|undefined;
const reason={code:6000,message:'Disconnected by user'};
const cancelMessage='WalletConnect cancelled.';
const relayMessage='WalletConnect relay did not respond. Check internet access and whether this domain is allowed by the Reown project.';
function client(){
 if(!clientPromise){
  const projectId=process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();
  if(!projectId||!/^\w{32}$/.test(projectId))throw Error('WalletConnect project is not configured.');
  clientPromise=import('@walletconnect/sign-client').then(m=>m.SignClient.init({
    projectId,
    metadata:{name:'Milestone Stellar Escrow',description:'Stellar testnet milestone escrow. Test XLM only.',url:'https://stellar-milestone-escrow-kappa.vercel.app',icons:['https://stellar-milestone-escrow-kappa.vercel.app/icon.svg']},
    logger:'error',
  })).catch(e=>{clientPromise=undefined;throw e});
 }
 return clientPromise;
}
function detail(e:unknown,fallback:string){
 if(!e||typeof e!=='object'||!('message' in e)||typeof e.message!=='string')return fallback;
 // Never display authentication tokens or pairing URIs.
 if(/401|403|unauthori[sz]ed|forbidden|project id|origin/i.test(e.message))return 'WalletConnect relay rejected the project or website origin. Check the Reown project plan and domain allowlist.';
 if(/token|auth|jwt|wc:|https?:\/\//i.test(e.message))return fallback;
 return e.message.slice(0,250);
}
export async function pairWallet(show:(pairing:Pairing)=>void,signal:AbortSignal,progress:(message:string)=>void){
 let abandoned=false;
 let cleanup=()=>{};
 const step=<T>(promise:Promise<T>,ms:number,message:string)=>abortable(within(promise,ms,message),signal);
 try{
  const c=await step(client(),35000,relayMessage);
  if(signal.aborted)throw Error(cancelMessage);
  progress('Connecting to the WalletConnect relay…');
  // Open the relay before proposing so the failure location is explicit.
  if(!c.core.relayer.connected)await step(c.core.relayer.transportOpen(),35000,relayMessage);
  if(signal.aborted)throw Error(cancelMessage);
  progress('Creating a Stellar Testnet pairing…');
  const proposal=c.connect({optionalNamespaces:namespaces()});
  // Once the SDK returns, even a cancelled attempt must dispose only its own pairing.
  const result=proposal.then(({uri,approval})=>{
    const pairTopic=uri?.split('@')[0]?.slice(3);
    let disposed=false;
    const approvalPromise=approval();
    cleanup=()=>{
      if(disposed)return;disposed=true;
      if(pairTopic)void c.core.pairing.disconnect({topic:pairTopic}).catch(()=>{});
      void approvalPromise.then(s=>c.disconnect({topic:s.topic,reason})).catch(()=>{});
    };
    // The caller may be gone before the proposal returns.
    if(abandoned||signal.aborted)cleanup();
    // Consume early rejection until the UI starts awaiting approval.
    void approvalPromise.catch(()=>{});
    return {uri,approvalPromise};
  });
  const {uri,approvalPromise}=await step(result,65000,'WalletConnect could not publish the pairing. Check the relay project configuration and retry.');
  if(!uri)throw Error('WalletConnect did not return a pairing URI.');
  const qr=await step(QRCode.toDataURL(uri,{errorCorrectionLevel:'M',margin:2,width:264}),5000,'Unable to render the pairing QR.');
  if(signal.aborted)throw Error(cancelMessage);
  show({uri,qr});
  const session=await step(approvalPromise,150000,'WalletConnect approval timed out. Open Varial and approve the Testnet connection.');
  if(signal.aborted)throw Error(cancelMessage);
  const address=testnetAddress(session);
  return {address,topic:session.topic};
 }catch(e){
  abandoned=true;cleanup();
  if(signal.aborted)throw Error(cancelMessage);
  throw Error(detail(e,relayMessage));
 }
}
export async function assertWalletConnect(address:string,topic:string|undefined){
 if(!topic)throw Error('WalletConnect session is not active. Reconnect.');
 const c=await client();
 const s=c.session.get(topic);
 if(testnetAddress(s)!==address)throw Error('WalletConnect account changed. Reconnect.');
 return {c,topic};
}
export async function signWalletConnect(address:string,xdr:string,topic:string|undefined,progress:SigningProgress){
 const {c,topic:sessionTopic}=await assertWalletConnect(address,topic);
 progress('Checking WalletConnect relay…');
 if(!c.core.relayer.connected)await within(c.core.relayer.transportOpen(),25000,'WalletConnect relay disconnected. Reconnect your wallet before retrying.');
 await assertWalletConnect(address,sessionTopic);
 const sent=(event:{topic:string;id:number;chainId:string;request:{method:string;params?:unknown}})=>{
  if(event.topic!==sessionTopic||event.chainId!==CHAIN||event.request.method!==SIGN_METHOD)return;
  const params=event.request.params as {xdr?:unknown}|undefined;
  if(params?.xdr!==xdr)return;
  progress('Signature request dispatched. Review it in Varial. If Discover shows no sheet, switch to Home or open the wallet.',varialSigningLink(event.id,sessionTopic));
 };
 c.on('session_request_sent',sent);
 try {
  progress('Sending signature request to Varial…');
  const result=await within(c.request<{signedXDR:string}>({topic:sessionTopic,...signingRequest(xdr)}),120000,'WalletConnect signature timed out. Nothing was submitted. Dismiss any old wallet request and reconnect before retrying.');
  if(typeof result?.signedXDR!=='string'||!result.signedXDR)throw Error('WalletConnect did not return a signed transaction.');
  await assertWalletConnect(address,sessionTopic);
  return result.signedXDR;
 }finally{c.off('session_request_sent',sent)}
}
export async function disconnectWalletConnect(topic:string|undefined){
 if(topic&&clientPromise)await within((await clientPromise).disconnect({topic,reason}),5000,'Disconnect timed out.').catch(()=>{});
}
