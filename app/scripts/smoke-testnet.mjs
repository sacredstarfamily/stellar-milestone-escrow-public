// Read-only smoke test against the recorded public testnet deployment. No wallet required.
import * as m from '../src/network.ts';
 const demo=await m.readMilestone(BigInt(m.DEMO_ID));
 if(demo.id!==BigInt(m.DEMO_ID)||demo.state!=='Released'||demo.amount!==10000000n) throw Error('Unexpected demo state or amount. Testnet may have reset.');
 for(const receipt of m.DEMO_RECEIPTS){const tx=await m.server.getTransaction(receipt.hash);if(tx.status!=='SUCCESS')throw Error(`Receipt not confirmed at current RPC: ${receipt.hash}`);}
 console.log('Testnet smoke passed; milestone',demo.id.toString(),demo.state,'and',m.DEMO_RECEIPTS.length,'transaction receipts confirmed.');
