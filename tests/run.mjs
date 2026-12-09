import { build } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const shell = fileURLToPath(new URL('./support/AllStepsShell.tsx', import.meta.url));
// Built tests are written inside the project so that package imports such as react resolve normally.
const outDir = fileURLToPath(new URL('../node_modules/.tmp/tests/', import.meta.url));
mkdirSync(outDir, { recursive: true });

for (const entry of ['tests/virtual-lab.test.ts', 'tests/render.test.tsx', 'tests/a11y.test.tsx']) {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    esbuild: { jsx: 'automatic' },
    // Render tests replace the step-by-step shell with one that renders every step.
    resolve: { alias: entry.endsWith('.test.tsx') ? [{ find: /^.*components\/ExperimentShell$/, replacement: shell }] : [] },
    build: { ssr: entry, target: 'node20', write: false, minify: false },
  });
  const testModule = output.output.find((chunk) => chunk.type === 'chunk');
  const file = `${outDir}${entry.split('/').pop().replace(/\.tsx?$/, '.mjs')}`;
  writeFileSync(file, testModule.code);
  await import(pathToFileURL(file).href);
}
