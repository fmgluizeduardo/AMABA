// Moldura do site: título, ícones, cores do navegador e letras usadas.
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import '@fontsource/barlow-semi-condensed/latin-900-italic.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Motora Barretos',
  description:
    'A comunidade dos motoristas de aplicativo de Barretos. Conversas, avisos, grupos, reuniões e ações em um só lugar.',
  applicationName: 'Motora Barretos',
  appleWebApp: { capable: true, title: 'Motora Barretos', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [
      { url: '/icone-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/sinal.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icone-180.png', sizes: '180x180', type: 'image/png' }],
  },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0c0d10',
  colorScheme: 'dark',
  interactiveWidget: 'resizes-content',
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
