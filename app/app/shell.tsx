'use client';
import dynamic from 'next/dynamic';

// Keep the wallet and transaction state mounted across Next.js routes.
const Milestone = dynamic(() => import('../src/main'), {
  ssr: false,
  loading: () => <main><p role="status">Loading Milestone on Stellar Testnet…</p></main>,
});
export default function MilestoneShell() { return <Milestone />; }
