import test from 'node:test';
import assert from 'node:assert/strict';
import {Account,Keypair,Networks,TransactionBuilder,Operation,Asset,BASE_FEE} from '@stellar/stellar-sdk';
import {verifySignedTransaction} from '../src/signature.ts';
const signer=Keypair.random(),other=Keypair.random();
const tx=(network=Networks.TESTNET,amount='1')=>new TransactionBuilder(new Account(signer.publicKey(),'0'),{fee:BASE_FEE,networkPassphrase:network})
 .addOperation(Operation.payment({destination:other.publicKey(),asset:Asset.native(),amount})).setTimeout(0).build();
test('accepts only a valid connected-account signature for the exact testnet intent',()=>{
 const prepared=tx(),signed=tx();signed.sign(signer);
 assert.equal(verifySignedTransaction(prepared,signed.toXDR(),signer.publicKey()).toXDR(),signed.toXDR());
 const wrong=tx();wrong.sign(other);
 assert.throws(()=>verifySignedTransaction(prepared,wrong.toXDR(),signer.publicKey()),/Missing valid signature/);
 const mainnet=tx(Networks.PUBLIC);mainnet.sign(signer);
 assert.throws(()=>verifySignedTransaction(prepared,mainnet.toXDR(),signer.publicKey()),/Missing valid signature/);
 const changed=tx(Networks.TESTNET,'2');changed.sign(signer);
 assert.throws(()=>verifySignedTransaction(prepared,changed.toXDR(),signer.publicKey()),/changed the transaction/);
 assert.throws(()=>verifySignedTransaction(prepared,prepared.toXDR(),signer.publicKey()),/Missing valid signature/);
});
