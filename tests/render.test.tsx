import test from 'node:test';
import assert from 'node:assert/strict';
import type { ComponentType, ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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

function renderAt(path: string, route: string, element: ReactElement): string {
  return renderToString(
    <GameStateProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={route} element={element} /></Routes>
      </MemoryRouter>
    </GameStateProvider>,
  );
}

const moduleExports = [m1, m2, m3, m4, m5, m6, m7, m8];

test('every step of every experiment renders without throwing', () => {
  let rendered = 0;
  MODULES.forEach((module, index) => {
    const components = Object.values(moduleExports[index]).filter((value) => typeof value === 'function') as ComponentType[];
    assert.equal(components.length, module.experimentIds.length, module.id);
    components.forEach((Component, i) => {
      const path = `/experiment/${module.id}/${module.experimentIds[i]}`;
      const html = renderAt(path, '/experiment/:moduleId/:expId', <Component />);
      assert(html.length > 200, path);
      rendered++;
    });
  });
  assert.equal(rendered, 31);
});

test('home, dashboard and every studio activity render', () => {
  assert(renderAt('/', '/', <Home />).length > 200);
  assert(renderAt('/dashboard', '/dashboard', <Dashboard />).length > 200);
  for (const activity of ['missions', 'tap', 'compare', 'workbench', 'mounting', 'fsr', 'sync', 'sampling', 'agreement', 'real', 'import', 'classroom', 'research']) {
    assert(renderAt(`/studio?activity=${activity}`, '/studio', <Studio />).length > 200, activity);
  }
});
