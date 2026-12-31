import './globals.css';
export const metadata = { title: 'LoveLoop', description: 'Private moments. Just for two.' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
