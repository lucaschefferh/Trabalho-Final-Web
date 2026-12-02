import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css'
import { AppShell } from './_components/AppShell'
import { Providers } from './_providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'Delivery',
  description: 'Peça online e acompanhe seu pedido em tempo real.',
}
export const viewport: Viewport = { themeColor: '#FCF9F2' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  )
}
