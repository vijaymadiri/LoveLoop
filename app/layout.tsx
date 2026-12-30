import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "LoveLoop — private moments",
  description: "A romantic private messaging space for the moments that matter."
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}