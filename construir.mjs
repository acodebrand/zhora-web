import * as esbuild from 'esbuild';
import fs from 'node:fs';

function fuentesEnLinea() {
  const css = fs.readFileSync('src/fuentes.css', 'utf8').replace(/url\((fuentes\/[^)]+\.woff2)\)/g, (_, ruta) =>
    `url(data:font/woff2;base64,${fs.readFileSync('src/' + ruta).toString('base64')})`);
  fs.writeFileSync('sitio/assets/css/fonts.css', css);
}

const opciones = {
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  legalComments: 'linked',
  loader: { '.webp': 'dataurl' },
  outfile: 'sitio/assets/js/zhora.js',
  logLevel: 'info'
};

fuentesEnLinea();

if (process.argv.includes('--vigilar')) {
  const ctx = await esbuild.context(opciones);
  await ctx.watch();
} else {
  await esbuild.build(opciones);
}
