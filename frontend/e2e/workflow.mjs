import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { startBrowserServer } from '../../backend/tests/browserServer.js';

test(
  'project controls, developer drag and fix, mobile QA and session revocation',
  { timeout: 60000 },
  async (t) => {
    const origin = await startBrowserServer(t);
    const browser = await chromium.launch({ channel: 'chrome' });
    t.after(() => browser.close());
    const password = randomUUID() + 'Az1!';
    const account = (name) => ({ name, email: name + '@example.org', password });
    async function request(path, body, token, method = 'POST', expected) {
      const response = await fetch(origin + '/api/v1' + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: JSON.stringify(body),
      });
      assert.ok(expected ? response.status === expected : response.ok, path + ' returned ' + response.status);
      return (await response.json()).data;
    }
    for (const name of ['owner', 'developer', 'tester']) await request('/auth/register', account(name));
    const owner = await request('/auth/login', account('owner'));
    const developer = await request('/auth/login', account('developer'));
    const admin = (path, body, method) => request(path, body, owner.token, method);
    const project = await admin('/projects', { name: 'Checkout' });
    const path = '/projects/' + project._id;
    await admin(path + '/members', { email: developer.user.email, role: 'developer' });
    await admin(path + '/members', { email: account('tester').email, role: 'qa_tester' });
    const issue = await admin(path + '/issues', {
      title: 'Payment fails',
      description: 'Cannot complete checkout',
    });
    const item = path + '/issues/' + issue._id;
    await admin(item, { assignee: developer.user.id }, 'PATCH');

    const button = (page, name) => page.getByRole('button', { name, exact: true });
    async function login(name, viewport = { width: 1720, height: 1000 }) {
      const page = await browser.newPage({ viewport });
      page.setDefaultTimeout(6000);
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
      );
      await page.goto(origin);
      await page.getByLabel('Email address').fill(account(name).email);
      await page.getByLabel('Password').fill(password);
      await button(page, 'Sign in').click();
      await page.locator('.project-shortcut').waitFor({ state: 'attached' });
      return page;
    }
    const manager = await login('owner');
    await manager.getByTitle('Projects', { exact: true }).click();
    for (const [action, status] of [
      ['Archive project', 'archived'],
      ['Reactivate project', 'active'],
    ]) {
      manager.once('dialog', (dialog) => dialog.accept());
      await button(manager, action).click();
      await manager.locator('.project-card').getByText(status, { exact: true }).waitFor();
      assert.equal((await admin(path, undefined, 'GET')).status, status);
    }
    const dev = await login('developer');
    await dev.getByTitle('Board', { exact: true }).click();
    await dev.locator('.issue-card').dragTo(dev.locator('.kanban-column').nth(1));
    await button(dev, 'Ready for QA →').click();
    await dev.getByLabel('Fix description').fill('Handle a declined card and allow a retry');
    await button(dev, 'Submit for QA').click();
    await dev.locator('.kanban-column').nth(2).locator('.issue-card').waitFor();

    const qa = await login('tester', { width: 390, height: 844 });
    await qa.getByTitle('Board', { exact: true }).click();
    await button(qa, 'Testing →').waitFor();
    assert.ok(await qa.getByRole('button', { name: /Report issue/ }).isDisabled());
    assert.ok(await qa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await button(qa, 'Testing →').click();
    await button(qa, 'Record QA checks →').click();
    const gates = qa.getByRole('checkbox');
    assert.equal(await gates.count(), 4);
    for (const gate of await gates.all()) await gate.check();
    await button(qa, 'Pass verification').click();
    await button(qa, 'Closed →').click();
    await qa.locator('.kanban-column').nth(5).locator('.issue-card').waitFor();
    assert.equal((await admin(item, undefined, 'GET')).status, 'closed');
    manager.once('dialog', (dialog) => dialog.accept());
    await button(manager, 'Sign out all devices').click();
    await button(manager, 'Sign in').waitFor();
    await request('/auth/me', undefined, owner.token, 'GET', 401);
  },
);
