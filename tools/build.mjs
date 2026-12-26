// Bundles src/ into dist/. With --serve, rebuilds on change and serves the demo page.
import fs from 'node:fs';
import esbuild from 'esbuild';

const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const options = {
  entryPoints: { 'tesla-charging-3d-card': 'src/card.js', 'tesla-charging-3d-scene': 'src/scene.js' },
  outdir: 'dist',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  define: { __VERSION__: JSON.stringify(version) },
  banner: { js: `/*! tesla-charging-3d-card ${version} | MIT | bundles three.js (MIT), see NOTICE.md */` },
  legalComments: 'none',
};
if (process.argv.includes('--serve')) {
  const context = await esbuild.context(options);
  await context.watch();
  const { port } = await context.serve({ servedir: '.' });
  console.log(`http://localhost:${port}/demo/`);
} else {
  await esbuild.build(options);
}
