import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComponentType, ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { GameStateProvider } from '../src/context/GameState';
import { MODULES } from '../src/data/modules';
import * as m1 from '../src/modules/m1-gait-fundamentals';
import * as m2 from '../src/modules/m2-joint-biomechanics';
import * as m3 from '../src/modules/m3-grf';
import * as m4 from '../src/modules/m4-imu';
import * as m5 from '../src/modules/m5-fsr';
import * as m6 from '../src/modules/m6-event-detection';
import * as m7 from '../src/modules/m7-pathological';
import * as m8 from '../src/modules/m8-antigravity';
import Home from '../src/pages/Home';
import Dashboard from '../src/pages/Dashboard';
import Studio from '../src/pages/Studio';

// axe-core is injected into each jsdom window as a script. Colour contrast needs real layout, so it is not checked here;
// check it manually in a browser (plan item U6).
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

async function violations(element: ReactElement, path: string, route: string) {
  const html = renderToString(
    <GameStateProvider><MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter></GameStateProvider>,
  );
  const dom = new JSDOM(`<!doctype html><html lang="en"><head><title>KinetraxLearn</title></head><body><main>${html}</main></body></html>`, { runScripts: 'outside-only' });
  dom.window.eval(axeSource);
  const axe = (dom.window as unknown as { axe: { run: (context: unknown, options: unknown) => Promise<{ violations: { id: string; impact: string; nodes: { html: string }[] }[] }> } }).axe;
  const result = await axe.run(dom.window.document, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  dom.window.close();
  return result.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
}

const describe = (found: Awaited<ReturnType<typeof violations>>) =>
  found.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.html.slice(0, 120)).join(' | ')}`).join('\n');

test('T18: pages and experiments have no serious or critical axe violations', async () => {
  const pages: [string, ReactElement, string, string][] = [
    ['home', <Home />, '/', '/'],
    ['dashboard', <Dashboard />, '/dashboard', '/dashboard'],
    ...['missions', 'tap', 'compare', 'workbench', 'mounting', 'fsr', 'sync', 'sampling', 'agreement', 'real', 'import', 'classroom', 'research']
      .map((activity): [string, ReactElement, string, string] => [`studio ${activity}`, <Studio />, `/studio?activity=${activity}`, '/studio']),
  ];
  const modules = [m1, m2, m3, m4, m5, m6, m7, m8];
  MODULES.forEach((module, index) => {
    const components = Object.values(modules[index]).filter((value) => typeof value === 'function') as ComponentType[];
    components.forEach((Component, i) => pages.push([module.experimentIds[i], <Component />, `/experiment/${module.id}/${module.experimentIds[i]}`, '/experiment/:moduleId/:expId']));
  });
  const failures: string[] = [];
  for (const [name, element, path, route] of pages) {
    const found = await violations(element, path, route);
    if (found.length) failures.push(`${name}\n${describe(found)}`);
  }
  assert.equal(failures.length, 0, failures.join('\n\n'));
});
