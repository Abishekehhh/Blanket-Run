import assert from 'node:assert/strict'
import test from 'node:test'
import { dashboardNavigation, getDashboardPage } from './dashboardNavigation.js'

test('each role sidebar item resolves to a dedicated dashboard page', () => {
  for (const [role, items] of Object.entries(dashboardNavigation)) {
    assert.equal(new Set(items.map((item) => item.page)).size, items.length)
    for (const item of items) {
      assert.equal(getDashboardPage(role, item.label), item.page)
    }
  }
})

test('unknown sidebar items fall back to the overview', () => {
  assert.equal(getDashboardPage('volunteer', 'Unknown'), 'overview')
})
