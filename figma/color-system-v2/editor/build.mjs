import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../..');
const candidates=[process.env.PALETTE_NODE_MODULES,path.join(root,'node_modules')].filter(Boolean);
let deps;for(const candidate of candidates)try{await fs.access(path.join(candidate,'esbuild/package.json'));deps=candidate;break;}catch{}
if(!deps)throw new Error('Install project dependencies or set PALETTE_NODE_MODULES.');
const require=createRequire(path.join(deps,'esbuild/package.json'));const {build}=require('esbuild');
const worker=await build({absWorkingDir:root,entryPoints:[path.join(dir,'compute-worker.ts')],bundle:true,write:false,format:'iife',target:'es2022',minify:true});
const result=await build({absWorkingDir:root,entryPoints:[path.join(dir,'App.tsx')],bundle:true,write:false,outfile:'palette.js',format:'iife',target:'es2022',jsx:'automatic',minify:true,nodePaths:[deps],loader:{'.woff2':'dataurl','.woff':'dataurl'},define:{'process.env.NODE_ENV':'"production"',__PALETTE_WORKER__:JSON.stringify(worker.outputFiles[0].text)},legalComments:'eof'});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text,css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const licenseFiles=[path.join(root,'LICENSE'),path.join(root,'THIRD_PARTY_NOTICES.md'),path.join(deps,'medeo-font/LICENSE.txt'),path.join(deps,'react/LICENSE'),path.join(deps,'react-dom/LICENSE'),path.join(deps,'lucide-react/LICENSE')];
const licenses=(await Promise.all(licenseFiles.map(async file=>`${path.dirname(file) === root ? "sloyui" : path.basename(path.dirname(file))}/${path.basename(file)}\n${await fs.readFile(file,'utf8')}`))).join('\n\n').replaceAll('-->','-- >').replace(/[ \t]+$/gm, '');
const html=`<!doctype html><html lang="ru" data-theme="light" data-surface="shell" data-density="default" data-radius="default" data-borders="off"><head><!-- Bundled dependency licenses\n${licenses}\n--><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Palette Lab · Sloy UI</title><script>try{const p=JSON.parse(localStorage.getItem('sloy-palette-lab-view')||'{}');const t=p.themes==='Light'||p.themes==='Dark'?p.themes.toLowerCase():matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.dataset.surfaceScheme=p.scheme==='Dimmed'?'dimmed':'standard';document.documentElement.dataset.borders=p.borders==='on'?'on':'off';document.documentElement.dataset.radius='default';document.documentElement.dataset.density=p.density==='compact'?'compact':'default';document.documentElement.style.colorScheme=t}catch{}</script><style>${css.replaceAll('</style','<\\/style')}</style></head><body><div id="root"></div><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`;
const file=path.resolve(dir,'../palette-editor.html');await fs.writeFile(file,html);console.log(JSON.stringify({file,bytes:Buffer.byteLength(html),offline:true}));
