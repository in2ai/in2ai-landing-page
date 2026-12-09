// @ts-check
import node from '@astrojs/node';
import { defineConfig, envField, fontProviders } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  // Las páginas siguen prerenderizadas. Solo /api/contact se genera al recibir
  // la petición, y el servidor standalone del adaptador sirve ambas cosas.
  adapter: node({ mode: 'standalone', bodySizeLimit: 64 * 1024 }),
  session: false,
  // Detrás de nginx, el origen del navegador es https://in2ai.com y el de Node
  // es el puerto local. Estas entradas permiten fiarse de X-Forwarded-* para
  // que el envío del formulario no reciba un 403.
  security: {
    allowedDomains: [
      { hostname: 'in2ai.com', protocol: 'https' },
      { hostname: 'www.in2ai.com', protocol: 'https' },
    ],
  },
  env: {
    schema: {
      // Opcionales en el build: el VPS los inyecta al arrancar `pnpm start`.
      EMAIL_USER: envField.string({ context: 'server', access: 'secret', optional: true }),
      EMAIL_PASS: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  // Fuentes servidas desde el propio sitio (no desde fonts.googleapis.com, que bloqueaba el
  // render) y con fallbacks ajustados a sus métricas para que el cambio no mueva el texto.
  // Solo los pesos que se usan: 400 (por defecto), 500, 600 y 700.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: ['400 700'],
      styles: ['normal'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Space Grotesk',
      cssVariable: '--font-space-grotesk',
      weights: ['400 700'],
      styles: ['normal'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Instrument Serif',
      cssVariable: '--font-instrument-serif',
      weights: [400],
      styles: ['normal', 'italic'],
      fallbacks: ['serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'JetBrains Mono',
      cssVariable: '--font-jetbrains-mono',
      weights: ['400 500'],
      styles: ['normal'],
      fallbacks: ['monospace'],
    },
  ],
  // URL pública: la usan las etiquetas hreflang y canonical, que necesitan URLs absolutas.
  site: 'https://in2ai.com',
  // El español sigue en la raíz (/) y el inglés vive en /en/. Si se añade un idioma,
  // hay que darlo de alta aquí y en src/i18n/index.ts.
  i18n: {
    locales: ['es', 'en'],
    defaultLocale: 'es',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    plugins: [tailwindcss()]
  }
});
