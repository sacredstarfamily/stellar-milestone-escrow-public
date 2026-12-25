import {StrKey} from '@stellar/stellar-sdk';
export const CHAIN='stellar:testnet';
export const SIGN_METHOD='stellar_signXDR';
export function namespaces(){return {stellar:{chains:[CHAIN],methods:[SIGN_METHOD],events:[]}}}
type Session={expiry:number;namespaces:Record<string,{accounts:string[];methods:string[]}>};
export function testnetAddress(session:Session, now=Math.floor(Date.now()/1000)):string {
 if(session.expiry<=now)throw Error('WalletConnect session expired. Reconnect.');
 const ns=session.namespaces.stellar||session.namespaces[CHAIN];
 if(!ns?.methods.includes(SIGN_METHOD))throw Error('WalletConnect session did not approve testnet transaction signing.');
 const accounts=ns.accounts.filter(a=>a.startsWith(CHAIN+':')).map(a=>a.slice(CHAIN.length+1)).filter(a=>StrKey.isValidEd25519PublicKey(a));
 if(new Set(accounts).size!==1)throw Error('Select exactly one Stellar Testnet account in Varial and reconnect.');
 return accounts[0];
}
export function signingRequest(xdr:string) {
 return {chainId:CHAIN,request:{method:SIGN_METHOD,params:{xdr}}};
}

// WalletConnect's native request handoff, distinct from the initial pairing URI.
export function varialSigningLink(requestId:number, sessionTopic:string):string|undefined {
 if(!Number.isSafeInteger(requestId)||requestId<=0||!/^[a-f0-9]{64}$/i.test(sessionTopic))return undefined;
 return `freighterwallet://wc?requestId=${requestId}&sessionTopic=${sessionTopic}`;
}
