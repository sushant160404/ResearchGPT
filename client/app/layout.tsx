import type { Metadata } from 'next';
import { Newsreader, Public_Sans } from 'next/font/google';
import './globals.css';

const serif = Newsreader({ subsets: ['latin'], variable: '--serif' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--sans' });

export const metadata: Metadata = { title: 'ResearchGPT', description: 'Read, compare and cite academic papers with an AI assistant.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className={`${serif.variable} ${sans.variable}`}>{children}</body></html>;
}
