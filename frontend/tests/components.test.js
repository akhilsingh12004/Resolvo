import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server, ProjectsPage;
before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    cacheDir: 'node_modules/.vite-tests',
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  ({ ProjectsPage } = await server.ssrLoadModule('/src/ProjectPages.jsx'));
});
after(async () => server?.close());

function renderProject(role, status) {
  const projects = [
    {
      _id: 'p',
      name: 'Checkout',
      status,
      members: [
        { user: 'other', role: 'admin' },
        { user: 'me', role },
      ],
    },
  ];
  return renderToStaticMarkup(createElement(ProjectsPage, { projects, userId: 'me' }));
}

test('admin can archive an active project', () => {
  assert.match(renderProject('admin', 'active'), /Archive project/);
});
test('admin can restore an archived project', () => {
  const html = renderProject('admin', 'archived');
  assert.match(html, /Reactivate project/);
  assert.doesNotMatch(html, /Archive project/);
});
test('members cannot use another admin’s project controls', () => {
  for (const role of ['developer', 'qa_tester']) {
    for (const status of ['active', 'archived']) {
      assert.doesNotMatch(renderProject(role, status), /Archive project|Reactivate project/);
    }
  }
});
