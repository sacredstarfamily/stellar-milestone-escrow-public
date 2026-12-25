export const MOBILE_WALLET_HINT = 'No desktop Varial extension detected. Use WalletConnect for Varial mobile.';
export const VARIAL_MOBILE_HINT = 'Use WalletConnect in the Varial Discover browser, not the desktop extension.';
export const WALLET_DOWNLOAD = 'https://varialwallet.com/';
export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export type WalletKind = 'varial' | 'walletconnect';
export type WalletConnection = {address:string; kind:WalletKind; topic?:string};
export type SigningProgress = (message:string, handoff?:string)=>void;
export type Approval = (description:string, sign:(progress:SigningProgress)=>Promise<string>)=>Promise<string>;
export type WalletAdapter = {
  isConnected: () => Promise<{isConnected:boolean; error?:unknown}>;
  requestAccess: () => Promise<{address:string; error?: {message?:string}|null}>;
  getNetworkDetails: () => Promise<{networkPassphrase:string; error?:unknown}>;
};
export function within<T>(promise:Promise<T>,ms:number,message:string):Promise<T>{
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error(message)),ms);
    promise.then(v=>{clearTimeout(timeout);resolve(v)},e=>{clearTimeout(timeout);reject(e)});
  });
}
export async function connectVarial(adapter:WalletAdapter,isMobileInApp:boolean){
  if(isMobileInApp)throw Error(VARIAL_MOBILE_HINT);
  const installed=await within(adapter.isConnected(),6000,MOBILE_WALLET_HINT);
  if(!installed.isConnected)throw Error(MOBILE_WALLET_HINT);
  const result=await within(adapter.requestAccess(),60000,'Wallet approval timed out. Open or unlock Varial, then try Connect again.');
  if(result.error||!result.address)throw Error(result.error?.message||'Wallet connection was not approved. Unlock Varial and try again.');
  const info=await within(adapter.getNetworkDetails(),10000,'Unable to read the wallet network. Switch Varial to Testnet and try again.');
  if(info.error||info.networkPassphrase!==TESTNET_PASSPHRASE)throw Error('Switch Varial to Stellar Testnet, then try again. Mainnet is disabled.');
  return result.address;
}
