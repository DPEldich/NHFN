import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dpeldich.github.io',
  base: process.env.ASTRO_BASE ?? '/',
  trailingSlash: 'always',
});
