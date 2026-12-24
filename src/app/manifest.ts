// Dados que permitem instalar o app no Android, iPhone e computador.
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Motora Barretos',
    short_name: 'Motora',
    lang: 'pt-BR',
    description: 'Comunidade dos motoristas de aplicativo de Barretos.',
    scope: '/',
    start_url: '/',
    display: 'standalone',
    background_color: '#0c0d10',
    theme_color: '#0c0d10',
    categories: ['social', 'travel'],
    icons: [
      { src: '/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Conversas', url: '/#conversas' },
      { name: 'Mural de avisos', url: '/#mural' },
      { name: 'Agenda', url: '/#agenda' },
    ],
  };
}
