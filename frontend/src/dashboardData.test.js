import assert from 'node:assert/strict'
import test from 'node:test'
import { getActivityDescription, getAssignmentUrgency, getPendingPickups } from './dashboardData.js'

test('pending pickup overview is centre-scoped and excludes delivered assignments', () => {
  const assignments = [
    { id: 'available', centreId: 'cc-1', status: 'Available' },
    { id: 'claimed', centreId: 'cc-1', status: 'Claimed' },
    { id: 'delivered', centreId: 'cc-1', status: 'Delivered' },
    { id: 'other-centre', centreId: 'cc-2', status: 'In Transit' },
  ]

  assert.deepEqual(getPendingPickups(assignments, 'cc-1').map(({ id }) => id), ['available', 'claimed'])
  assert.deepEqual(getPendingPickups(assignments, 'cc-3'), [])
})

test('assignment urgency preserves recorded values and marks legacy values as unrecorded', () => {
  assert.equal(getAssignmentUrgency({ urgency: 'Critical' }), 'Critical')
  assert.equal(getAssignmentUrgency({}), 'Not recorded')
})

test('activity descriptions reflect recorded transaction details', () => {
  const data = {
    donations: [{ id: 'don-1', category: 'Blanket' }],
    volunteers: [{ id: 'vol-1', name: 'Arun Kumar' }],
  }
  assert.equal(
    getActivityDescription({ type: 'CLAIMED', donationId: 'don-1', volunteerId: 'vol-1', quantity: 40 }, data),
    'Pickup claimed by Arun Kumar: 40 blankets',
  )
  assert.equal(
    getActivityDescription({ type: 'STATUS_UPDATE', status: 'In Transit' }, data),
    'Delivery status changed to In Transit',
  )
})
