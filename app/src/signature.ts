import {Keypair,Transaction,TransactionBuilder,Networks} from '@stellar/stellar-sdk';

// Only accept the exact prepared testnet transaction and a valid signature by the expected G-address.
export function verifySignedTransaction(prepared:Transaction,signedXdr:string,address:string):Transaction {
 const signed=TransactionBuilder.fromXDR(signedXdr,Networks.TESTNET);
 if(!(signed instanceof Transaction)||signed.source!==address||prepared.source!==address)throw Error('Wallet changed the transaction source. Nothing was sent.');
 const expected=prepared.hash(), actual=signed.hash();
 if(actual.length!==expected.length||!actual.every((byte,i)=>byte===expected[i]))throw Error('Wallet changed the transaction. Nothing was sent.');
 const signer=Keypair.fromPublicKey(address);
 if(!signed.signatures.some(sig=>signer.verify(expected,sig.signature)))throw Error('Missing valid signature from the connected account. Nothing was sent.');
 return signed;
}
