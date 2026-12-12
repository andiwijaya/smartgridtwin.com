import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {basename, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeEngineeringSite} from '../engineering/site.mjs';
import {localePlugin} from './language.mjs';
import {publishLanguages} from './publish-languages.mjs';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const dist = join(root, 'dist');
const commit = process.env.SMARTGRID_RELEASE_SHA ?? null;
if (commit !== null && !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Expected a full SmartGridTwin commit SHA.');

const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));
const engine = lock.packages['node_modules/@andiwijaya/common-engine'].version;
const installed = JSON.parse(await readFile(join(root, 'node_modules/@andiwijaya/common-engine/package.json'), 'utf8'));
if (installed.version !== engine) throw new Error('Installed Common Engine does not match the lockfile.');

const existingDist = await realpath(dist).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
if (existingDist && existingDist !== dist) throw new Error('Expected dist inside the SmartGridTwin checkout.');
await rm(dist, {recursive: true, force: true});
for (const directory of ['play', 'microgrid', 'promo', 'solar-lab/tutorial/images', 'wind-lab/tutorial/images', 'micro-hydro-lab/tutorial/images', 'tutorial/images', 'panduan-komponen-energi/images']) {
  await mkdir(join(dist, directory), {recursive: true});
}

const staticFiles = [
  'index.html', '404.html', 'article.html', 'home.css', 'styles.css', 'script.js', 'analytics.js',
  'panduan-komponen-energi/index.html', 'panduan-komponen-energi/article.css',
  'smartgrid-hero.png', 'robots.txt', 'sitemap.xml',
  'promo/tawaran-arunika.webp', 'promo/solar-lab.webp', 'promo/wind-lab.webp', 'promo/micro-hydro-lab.webp',
  'play/index.html', 'play/game.css', 'play/game.mjs', 'play/scene.mjs',
  'play/simulation.mjs', 'play/world.mjs', 'play/territory-preview.webp',
  'tutorial/tutorial.css', 'tutorial/tutorial.js',
  ...['bangun', 'distribusi', 'hp', 'pemulihan', 'peta', 'servis', 'tawaran', 'upgrade', 'wilayah']
    .map(name => 'tutorial/images/' + name + '.webp'),
  ...['mulai', 'meter', 'peringatan', 'hemat', 'hasil']
    .map(name => 'solar-lab/tutorial/images/' + name + '.webp'),
  ...['mulai', 'pompa', 'proteksi', 'hp', 'hasil']
    .map(name => 'wind-lab/tutorial/images/' + name + '.webp'),
  ...['mulai', 'pintu-air', 'peringatan-debit', 'hp', 'hasil']
    .map(name => 'micro-hydro-lab/tutorial/images/' + name + '.webp'),
  ...['solar-atap', 'solar-sel', 'solar-perangkat', 'wind-pesisir', 'wind-rotor', 'wind-perangkat', 'hidro-intake', 'hidro-pipa', 'hidro-mesin']
    .map(name => 'panduan-komponen-energi/images/' + name + '.webp'),
  ...['solar-atap', 'wind-pesisir', 'hidro-intake']
    .map(name => 'panduan-komponen-energi/images/' + name + '-640.webp'),
];
await Promise.all(staticFiles.map(file => copyFile(join(root, file), join(dist, file))));
await copyFile(join(root, 'play/pilot.css'), join(dist, 'microgrid/pilot.css'));
await copyFile(join(root, 'node_modules/three/LICENSE'), join(dist, 'microgrid/three-license.txt'));
await copyFile(join(root, 'node_modules/three/LICENSE'), join(dist, 'solar-lab/three-license.txt'));
await copyFile(join(root, 'node_modules/three/LICENSE'), join(dist, 'wind-lab/three-license.txt'));
await copyFile(join(root, 'node_modules/three/LICENSE'), join(dist, 'micro-hydro-lab/three-license.txt'));

const tutorialAssets = new Map();
for (const asset of ['tutorial.css', 'tutorial.js']) {
  const bytes = await readFile(join(root, 'tutorial', asset));
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const filename = asset.replace('.', '-' + hash + '.');
  await writeFile(join(dist, 'tutorial', filename), bytes);
  tutorialAssets.set(asset, filename);
}
for (const [route, prefix] of [
  ['tutorial', ''],
  ['solar-lab/tutorial', '../../tutorial/'],
  ['wind-lab/tutorial', '../../tutorial/'],
  ['micro-hydro-lab/tutorial', '../../tutorial/'],
]) {
  let tutorial = await readFile(join(root, route, 'index.html'), 'utf8');
  for (const [asset, filename] of tutorialAssets) {
    tutorial = tutorial.replace('"' + prefix + asset + '"', '"' + prefix + filename + '"');
  }
  await writeFile(join(dist, route, 'index.html'), tutorial);
}

const localizedAssets = new Map();
await Promise.all([
  ['microgrid', 'play/pilot.mjs'],
  ['solar-lab', 'solar-lab/lab.mjs'],
  ['wind-lab', 'wind-lab/lab.mjs'],
  ['micro-hydro-lab', 'micro-hydro-lab/lab.mjs'],
].map(async ([route,entry])=>{
  let primary;
  for (const lang of ['id', 'en']) {
    const result = await build({
      absWorkingDir: root,
      plugins: [localePlugin(root,lang)],
      entryPoints: [entry],
      outdir: 'dist/' + route + '/assets',
      entryNames: '[name]-[hash]',
      chunkNames: '[name]-[hash]',
      bundle: true,
      splitting: true,
      minify: true,
      format: 'esm',
      target: 'es2022',
      metafile: true,
    });
    const bundle = Object.entries(result.metafile.outputs).find(([, info]) => info.entryPoint === entry);
    if (!bundle) throw new Error('The ' + route + ' bundle is missing.');
    const file = '/' + route + '/assets/' + basename(bundle[0]);
    if (lang === 'id') primary = file;
    else localizedAssets.set(primary, file);
  }
  let page = await readFile(join(root, route, 'index.html'), 'utf8');
  page = page.replace('./' + basename(entry), './assets/' + basename(primary));
  if (route !== 'microgrid') {
    const labStyle = await readFile(join(root, route, 'lab.css'));
    const labStyleName = 'lab-' + createHash('sha256').update(labStyle).digest('hex').slice(0, 12) + '.css';
    await writeFile(join(dist, route, labStyleName), labStyle);
    page = page.replace('./lab.css', './' + labStyleName);
  }
  await writeFile(join(dist, route, 'index.html'), page);
}));
await writeEngineeringSite(root, dist, commit, localizedAssets);
await publishLanguages(root, dist, localizedAssets);
await writeFile(join(dist, 'release.json'), JSON.stringify({commit, engine}) + '\n');
