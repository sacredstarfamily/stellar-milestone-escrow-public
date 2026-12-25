import { Address, BASE_FEE, Contract, Networks, StrKey, TransactionBuilder, nativeToScVal, scValToNative, rpc } from '@stellar/stellar-sdk';
import deployment from './deployment.json';
import {parseAmount,decodeMilestone,type Milestone} from './model';
import {connectVarial,within,type WalletKind,type WalletConnection,type Approval} from './wallet';
import {verifySignedTransaction} from './signature';
import type {Pairing} from './walletconnect';
import {abortable} from './connection-attempt';
export {parseAmount,formatAmount,parseId,type Milestone} from './model';

export const RPC_URL = 'https://soroban-testnet.stellar.org';
export const NETWORK = Networks.TESTNET;
export const EXPLORER = 'https://stellar.expert/explorer/testnet';
export const CONTRACT_ID = deployment.contractId;
export const DEMO_ID = deployment.demoId;
export const DEMO_RECEIPTS = deployment.demoReceipts as { action: string; hash: string }[];
export const server = new rpc.Server(RPC_URL,{timeout:15000});
export type Action = 'submit' | 'release' | 'refund_expired';
export type Receipt = { action: string; hash: string };

function contract() {
  if (!StrKey.isValidContract(CONTRACT_ID)) throw Error('Testnet contract has not been configured.');
  return new Contract(CONTRACT_ID);
}
export async function assertTestnet(wallet?: WalletConnection) {
  if (wallet?.kind === 'varial') {
    const {getNetworkDetails,getAddress} = await import('@stellar/varial-sdk');
    const info = await within(getNetworkDetails(),10000,'Wallet network check timed out. Open Varial and reconnect.');
    if (info.error || info.networkPassphrase !== NETWORK) throw Error('Switch Varial to Stellar TESTNET. Mainnet is disabled.');
    const current = await within(getAddress(),10000,'Wallet account check timed out. Reconnect.');
    if (current.error || current.address !== wallet.address) throw Error('Wallet account changed. Reconnect first.');
  }
  if(wallet?.kind==='walletconnect')await (await import('./walletconnect')).assertWalletConnect(wallet.address,wallet.topic);
  const net = await server.getNetwork();
  if (net.passphrase !== NETWORK) throw Error('RPC is not on Stellar testnet.');
}
export async function connectWallet(kind:WalletKind,show:(pairing:Pairing)=>void,signal:AbortSignal,progress:(message:string)=>void):Promise<WalletConnection> {
 let wallet:WalletConnection|undefined;
 try {
   if(kind==='walletconnect'){
     const wc=await import('./walletconnect');
     const {address,topic}=await wc.pairWallet(show,signal,progress);
     wallet={address,kind,topic};
   }else{
     const sdk=await import('@stellar/varial-sdk');
     const address=await abortable(connectVarial(sdk,(window as Window & {stellar?: {platform?: string}}).stellar?.platform==='mobile'),signal);
     wallet={address,kind};
   }
   if(!StrKey.isValidEd25519PublicKey(wallet.address))throw Error('Wallet returned an unsupported public address.');
   // Validate the WC namespace and network without coupling a transport failure to the UI pairing.
   await abortable(assertTestnet(wallet),signal);
   return wallet;
 }catch(e){
   if(wallet?.kind==='walletconnect')void import('./walletconnect').then(wc=>wc.disconnectWalletConnect(wallet?.topic));
   throw e;
 }
}
export async function readMilestone(id: bigint, account?: string): Promise<Milestone> {
  const source = account || deployment.readAccount;
  if (!StrKey.isValidEd25519PublicKey(source)) throw Error('Connect a funded testnet wallet to read the contract.');
  const net = await server.getNetwork(); if (net.passphrase !== NETWORK) throw Error('RPC is not on Stellar testnet.');
  const tx = new TransactionBuilder(await server.getAccount(source), {fee:BASE_FEE,networkPassphrase:NETWORK})
    .addOperation(contract().call('get', nativeToScVal(id,{type:'u64'}))).setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw Error('Milestone not found or read failed on Stellar testnet.');
  return decodeMilestone(scValToNative(sim.result.retval));
}
async function send(wallet: WalletConnection, method: string, args: ReturnType<typeof nativeToScVal>[], approve:Approval, description:string) {
  const {address,kind}=wallet;
  await assertTestnet(wallet);
  const source=await server.getAccount(address).catch(e=>{
    if(e?.response?.status===404 || String(e?.message).includes('not found'))throw Error('This account is not funded on testnet. Use the free test XLM faucet first.');
    throw e;
  });
  const tx = new TransactionBuilder(source,{fee:BASE_FEE,networkPassphrase:NETWORK})
    .addOperation(contract().call(method,...args)).setTimeout(300).build();
  const prepared = await server.prepareTransaction(tx);
  await assertTestnet(wallet);
  const signedXdr=await approve(description,(progress)=>{
    if(kind==='walletconnect')return import('./walletconnect').then(wc=>wc.signWalletConnect(address,prepared.toXDR(),wallet.topic,progress));
    return (async()=>{
      const {signTransaction} = await import('@stellar/varial-sdk');
      const response = await within(signTransaction(prepared.toXDR(),{networkPassphrase:NETWORK,address}),120000,'Wallet signature timed out. No transaction was submitted.');
      if(response.error||!response.signedTxXdr||response.signerAddress!==address)throw Error(response.error?.message||'Wallet did not sign as the connected account.');
      return response.signedTxXdr;
    })();
  });
  const signed=verifySignedTransaction(prepared,signedXdr,address);
  await assertTestnet(wallet);
  const submission = await server.sendTransaction(signed);
  if (submission.status !== 'PENDING' && submission.status !== 'DUPLICATE') throw Error(`Transaction not accepted: ${submission.status}`);
  const hash = submission.hash;
  for (let i=0;i<40;i++) {
    const result = await server.getTransaction(hash);
    if (result.status === 'SUCCESS') return {hash, value: result.returnValue ? scValToNative(result.returnValue) : undefined};
    if (result.status === 'FAILED') throw Error(`Transaction failed. Verify receipt: ${EXPLORER}/tx/${hash}`);
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
  throw Error(`Confirmation pending. Do not retry blindly; check ${EXPLORER}/tx/${hash}`);
}
export async function fund(wallet:WalletConnection, payee: string, amount: string, deadline: string, approve:Approval) {
  const {address}=wallet;
  if (!StrKey.isValidEd25519PublicKey(payee) || address === payee) throw Error('Enter a distinct Stellar contractor public address (G...).');
  const time = Math.floor(new Date(deadline).getTime()/1000);
  if (!Number.isSafeInteger(time) || time <= Date.now()/1000) throw Error('Choose a future deadline.');
  const result = await send(wallet,'fund',[new Address(address).toScVal(),new Address(payee).toScVal(),nativeToScVal(parseAmount(amount),{type:'i128'}),nativeToScVal(BigInt(time),{type:'u64'})],approve,`Fund ${amount} test XLM for ${payee}, deadline ${new Date(deadline).toLocaleString()}`);
  if (result.value === undefined) throw Error(`Confirmed, but the ID could not be decoded. Receipt: ${EXPLORER}/tx/${result.hash}`);
  return {hash:result.hash,id:BigInt(String(result.value))};
}
export async function act(wallet:WalletConnection, method: Action, milestone: Milestone, approve:Approval) {
  const {address}=wallet;
  // Read fresh state before opening a wallet confirmation.
  const fresh = await readMilestone(milestone.id,address);
  const now = BigInt(Math.floor(Date.now()/1000));
  if (method === 'submit' && !(fresh.payee===address && fresh.state==='Funded' && now<fresh.deadline)) throw Error('Only the contractor may submit a funded milestone before the deadline.');
  if (method === 'release' && !(fresh.payer===address && fresh.state==='Submitted')) throw Error('Only the customer may release a submitted milestone.');
  if (method === 'refund_expired' && !(fresh.payer===address && fresh.state==='Funded' && now>=fresh.deadline)) throw Error('Only the customer may refund an expired, unsubmitted milestone.');
  return send(wallet,method,[nativeToScVal(fresh.id,{type:'u64'})],approve,`${method.replace('_',' ')} milestone #${fresh.id} (testnet)`);
}
