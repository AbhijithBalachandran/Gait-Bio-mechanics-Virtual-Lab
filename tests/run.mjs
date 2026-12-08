import { build } from 'vite';

const output = await build({
  configFile: false,
  logLevel: 'silent',
  build: { ssr: 'tests/virtual-lab.test.ts', write: false, minify: false },
});
const testModule = output.output.find((entry) => entry.type === 'chunk');
await import(`data:text/javascript;base64,${Buffer.from(testModule.code).toString('base64')}`);
