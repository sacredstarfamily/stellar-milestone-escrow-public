import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../src/styles.css';
import MilestoneShell from './shell';

export const metadata: Metadata = {
  title: 'Milestone | Stellar Escrow',
  description: 'Testnet-only milestone escrow for independent contractors. Fund work, submit deliverables, and release testnet payments.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><MilestoneShell />{children}</body></html>;
}
