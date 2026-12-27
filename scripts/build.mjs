import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
await mkdir('dist', { recursive: true });
// Lucide v1 omits PURE hints on its fresh component/context registrations.
// Preserve their side-effect-free nature after flattening modules into our ESM.
const lucidePure = { name: 'lucide-pure-registrations', setup(builder) {
  builder.onLoad({ filter: /lucide-react\/dist\/esm\/.*\.mjs$/ }, async ({path}) => ({
    contents: (await readFile(path, 'utf8')).replace(/= (createLucideIcon|forwardRef|createContext)\(/g, '= /* @__PURE__ */ $1(').replace(/^__iconData\.node;$/gm, ''), loader: 'js',
  }));
}};
// Preserve PURE annotations in the published ESM so consumers can remove unused forwardRef calls.
const kit = await build({ entryPoints: ['src/index.ts'], outdir: 'dist', bundle: true, splitting: true, metafile: true, chunkNames: 'chunks/[name]-[hash]', format: 'esm', platform: 'browser', target: 'es2022', external: ['react', 'react-dom', 'react/jsx-runtime'], minifySyntax: true, legalComments: 'none', banner: { js: '"use client";\n/*! Includes Lucide/Feather icons (ISC/MIT); see lucide-LICENSE.txt. */' }, plugins: [lucidePure] });
await build({ entryPoints: ['src/styles/styles.css', 'src/styles/tokens.css'], outdir: 'dist', bundle: true, minify: true });
await cp('src/tokens', 'dist/tokens', { recursive: true });
await cp('src/styles/fonts', 'dist/fonts', { recursive: true });
await cp('src/styles/fonts.css', 'dist/fonts.css');
await cp('node_modules/lucide-react/LICENSE', 'dist/lucide-LICENSE.txt');
const files = [...Object.keys(kit.metafile.outputs).map(path => path.slice('dist/'.length)), 'styles.css', 'tokens.css'];
const sizes = {};
for (const f of files) { const data = await readFile(`dist/${f}`); sizes[f] = { bytes: data.length, gzipBytes: gzipSync(data).length }; }
const button = await build({ stdin: { contents: "export { Button } from './dist/index.js';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', minify: true, external: ['react', 'react-dom', 'react/jsx-runtime'] });
sizes['button-only.js'] = { bytes: button.outputFiles[0].contents.length, gzipBytes: gzipSync(button.outputFiles[0].contents).length };
const all = await build({ entryPoints: ['dist/index.js'], bundle: true, write: false, format: 'esm', minify: true, external: ['react', 'react-dom', 'react/jsx-runtime'] });
sizes['all-components-minified.js'] = { bytes: all.outputFiles[0].contents.length, gzipBytes: gzipSync(all.outputFiles[0].contents).length };
await writeFile('docs/bundle-size.json', JSON.stringify(sizes, null, 2));
console.log(sizes);
