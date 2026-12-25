import test from 'node:test';
import assert from 'node:assert/strict';
import {connectVarial,within,TESTNET_PASSPHRASE,MOBILE_WALLET_HINT,VARIAL_MOBILE_HINT} from '../src/wallet.ts';
const ok={isConnected:async()=>({isConnected:true}),requestAccess:async()=>({address:'G_TEST'}),getNetworkDetails:async()=>({networkPassphrase:TESTNET_PASSPHRASE})};
test('missing desktop extension gives actionable mobile and desktop instructions without requesting access',async()=>{
 let called=false;await assert.rejects(connectVarial({...ok,isConnected:async()=>({isConnected:false}),requestAccess:async()=>{called=true;return {address:'G_TEST'}}},false),{message:MOBILE_WALLET_HINT});assert.equal(called,false);
});
test('Varial mobile marker is not an extension; fail immediately and offer web wallet',async()=>{
 let called=false;await assert.rejects(connectVarial({...ok,isConnected:async()=>{called=true;return {isConnected:false}},requestAccess:async()=>{called=true;return {address:'G_TEST'}}},true),{message:VARIAL_MOBILE_HINT});assert.equal(called,false);
});
test('desktop wallet connects on testnet and mainnet or denied access is rejected',async()=>{
 assert.equal(await connectVarial(ok,false),'G_TEST');await assert.rejects(connectVarial({...ok,getNetworkDetails:async()=>({networkPassphrase:'Public Global Stellar Network ; September 2015'})},false),/Mainnet is disabled/);await assert.rejects(connectVarial({...ok,requestAccess:async()=>({address:'',error:{message:'Denied'}})},false),/Denied/);
});
test('stalled wallet request times out rather than disabling UI indefinitely',async()=>{await assert.rejects(within(new Promise(()=>{}),10,'timeout'),/timeout/);assert.equal(await within(Promise.resolve(3),100,'timeout'),3)});

