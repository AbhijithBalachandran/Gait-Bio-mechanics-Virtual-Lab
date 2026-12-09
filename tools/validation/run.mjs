import { build } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const outDir = fileURLToPath(new URL('../../node_modules/.tmp/validation/', import.meta.url));
mkdirSync(outDir, { recursive: true });
for (const name of ['gaitpdb', 'opensimExample']) {
  const output = await build({ configFile: false, logLevel: 'silent', build: { ssr: `tools/validation/${name}.ts`, target: 'node20', write: false, minify: false } });
  const file = `${outDir}${name}.mjs`;
  // Keep import.meta.url pointing at the source file so relative paths resolve from tools/validation/.
  const source = JSON.stringify(pathToFileURL(fileURLToPath(new URL(`./${name}.ts`, import.meta.url))).href);
  writeFileSync(file, output.output.find((chunk) => chunk.type === 'chunk').code.replaceAll('import.meta.url', source));
  await import(pathToFileURL(file).href);
}
