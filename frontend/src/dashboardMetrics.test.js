import assert from 'node:assert/strict'
import test from 'node:test'
import { getVolunteerMetrics } from './dashboardMetrics.js'

test('items in transit counts only assignments actually In Transit', () => {
  const assignment = { volunteerId: 'vol-1', quantity: 40 }
  const transitions = [
    ['Claimed', 0, 0],
    ['Picked Up', 0, 0],
    ['In Transit', 40, 0],
    ['Delivered', 0, 1],
  ]

  for (const [status, itemsInTransit, completed] of transitions) {
    const metrics = getVolunteerMetrics([{ ...assignment, status }], 'vol-1')
    assert.equal(metrics.myAssignments, 1)
    assert.equal(metrics.itemsInTransit, itemsInTransit, `unexpected count at ${status}`)
    assert.equal(metrics.completed, completed, `unexpected completion count at ${status}`)
  }
})

test('volunteer metrics exclude assignments owned by other volunteers', () => {
  const metrics = getVolunteerMetrics([
    { volunteerId: 'vol-1', quantity: 12, status: 'In Transit' },
    { volunteerId: 'vol-2', quantity: 28, status: 'In Transit' },
  ], 'vol-1')

  assert.deepEqual(metrics, { myAssignments: 1, completed: 0, itemsInTransit: 12 })
})
