const assert = require('assert');
const fs = require('fs');
const path = require('path');

const testFile = path.join(__dirname, 'test-data.json');
if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
process.env.DATA_FILE = testFile;
process.env.PORT = '4101';

const server = require('./server');

async function runWorkflowTest() {
  try {
    const request = async (url, options = {}) => {
      const response = await fetch(url, options);
      const body = await response.json();
      return { status: response.status, body };
    };
    const postJson = (url, body) => request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const categories = ['Blanket', 'Jacket', 'Sweater'];
    const summarize = (donations) => {
      const byCategory = categories.map((category) => {
        const categoryDonations = donations.filter((donation) => donation.category === category);
        return {
          category,
          total: categoryDonations.reduce((sum, donation) => sum + donation.quantity, 0),
          available: categoryDonations.reduce((sum, donation) => sum + donation.available, 0),
          reserved: categoryDonations.reduce((sum, donation) => sum + donation.reserved, 0),
          claimed: categoryDonations.reduce((sum, donation) => sum + donation.claimed, 0),
          delivered: categoryDonations.reduce((sum, donation) => sum + donation.delivered, 0),
        };
      });
      return byCategory.reduce((result, item) => ({
        total: result.total + item.total,
        available: result.available + item.available,
        reserved: result.reserved + item.reserved,
        claimed: result.claimed + item.claimed,
        delivered: result.delivered + item.delivered,
        byCategory: [...result.byCategory, item],
      }), { total: 0, available: 0, reserved: 0, claimed: 0, delivered: 0, byCategory: [] });
    };
    const assertInventoryConsistent = async () => {
      const [stateResult, dashboardResult] = await Promise.all([
        request('http://localhost:4101/api/state'),
        request('http://localhost:4101/api/dashboard'),
      ]);
      assert.equal(stateResult.status, 200);
      assert.equal(dashboardResult.status, 200);
      const state = stateResult.body;
      const dashboard = dashboardResult.body;
      const globalSummary = summarize(state.donations);

      for (const donation of state.donations) {
        assert.equal(
          donation.quantity,
          donation.available + donation.reserved + donation.claimed + donation.delivered,
          `Inventory state does not reconcile for donation ${donation.id}`,
        );
      }
      assert.equal(dashboard.totalDonations, globalSummary.total);
      assert.deepEqual(dashboard.inventoryTotals, {
        total: globalSummary.total,
        available: globalSummary.available,
        reserved: globalSummary.reserved,
        claimed: globalSummary.claimed,
        delivered: globalSummary.delivered,
      });
      assert.deepEqual(dashboard.inventoryByCategory, globalSummary.byCategory);
      for (const centre of state.centres) {
        const centreSummary = summarize(state.donations.filter((donation) => donation.centreId === centre.id));
        assert.deepEqual(dashboard.inventoryByCentre[centre.id], centreSummary);
      }
      assert.equal(
        Object.values(dashboard.inventoryByCentre).reduce((sum, centre) => sum + centre.total, 0),
        dashboard.totalDonations,
      );
      return { state, dashboard };
    };

    const [arunLogin, priyaLogin] = await Promise.all([
      postJson('http://localhost:4101/api/auth/login', { role: 'volunteer', userId: 'u-vol' }),
      postJson('http://localhost:4101/api/auth/login', { role: 'volunteer', userId: 'u-vol-priya' }),
    ]);
    assert.equal(arunLogin.status, 200);
    assert.equal(arunLogin.body.user.volunteerId, 'vol-1');
    assert.equal(priyaLogin.status, 200);
    assert.equal(priyaLogin.body.user.id, 'u-vol-priya');
    assert.equal(priyaLogin.body.user.volunteerId, 'vol-11');

    await assertInventoryConsistent();
    const match = await request('http://localhost:4101/api/requests/req-001/match', { method: 'POST' });
    assert.equal(match.status, 200);
    assert.ok(match.body.matches.length > 0);
    assert.equal(match.body.request.matchedQuantity, 40);
    assert.equal(match.body.request.deliveredQuantity, 0);
    assert.equal(match.body.request.confirmedQuantity, 0);

    const { state: stateBeforeClaim } = await assertInventoryConsistent();
    const assignment = stateBeforeClaim.assignments.find((item) => item.requestId === 'req-001');
    assert.ok(assignment);
    assert.equal(assignment.urgency, 'Critical');
    assert.equal(stateBeforeClaim.assignments.filter((item) => item.requestId === 'req-001').length, 1);
    const donationBeforeClaim = stateBeforeClaim.donations.find((item) => item.id === assignment.donationId);

    const [arunClaim, priyaClaim] = await Promise.all([
      postJson(`http://localhost:4101/api/assignments/${assignment.id}/claim`, { volunteerId: 'vol-1' }),
      postJson(`http://localhost:4101/api/assignments/${assignment.id}/claim`, { volunteerId: 'vol-11' }),
    ]);
    const claims = [arunClaim, priyaClaim];
    assert.equal(claims.filter((result) => result.status === 200).length, 1);
    assert.equal(claims.filter((result) => result.status === 409).length, 1);
    assert.match(claims.find((result) => result.status === 409).body.error, /already been claimed/i);

    const winner = claims.find((result) => result.status === 200).body;
    const { state: stateAfterClaim } = await assertInventoryConsistent();
    const savedAssignment = stateAfterClaim.assignments.find((item) => item.id === assignment.id);
    const savedDonation = stateAfterClaim.donations.find((item) => item.id === assignment.donationId);
    assert.equal(savedAssignment.status, 'Claimed');
    assert.equal(savedAssignment.volunteerId, winner.volunteerId);
    assert.equal(savedDonation.claimed, donationBeforeClaim.claimed + assignment.quantity);
    assert.equal(savedDonation.reserved, donationBeforeClaim.reserved - assignment.quantity);
    assert.equal(stateAfterClaim.transactions.filter((item) => item.type === 'CLAIMED' && item.assignmentId === assignment.id).length, 1);
    assert.equal(stateAfterClaim.requests.find((item) => item.id === assignment.requestId).deliveredQuantity, 0);

    for (const status of ['Picked Up', 'In Transit', 'Delivered']) {
      const result = await request(`http://localhost:4101/api/assignments/${assignment.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      assert.equal(result.status, 200);
      const { state } = await assertInventoryConsistent();
      const requestProgress = state.requests.find((item) => item.id === assignment.requestId);
      if (status === 'Delivered') {
        assert.equal(requestProgress.deliveredQuantity, assignment.quantity);
        assert.equal(requestProgress.confirmedQuantity, 0);
        assert.equal(requestProgress.status, 'In Delivery');
      } else {
        assert.equal(requestProgress.deliveredQuantity, 0);
        assert.equal(requestProgress.confirmedQuantity, 0);
      }
    }
    const confirmation = await request(`http://localhost:4101/api/assignments/${assignment.id}/confirm`, { method: 'POST' });
    assert.equal(confirmation.status, 200);
    const { state: stateAfterConfirmation, dashboard: dashboardAfterDelivery } = await assertInventoryConsistent();
    assert.equal(dashboardAfterDelivery.inventoryTotals.claimed, 0);
    assert.equal(dashboardAfterDelivery.inventoryTotals.delivered, assignment.quantity);
    const confirmedRequest = stateAfterConfirmation.requests.find((item) => item.id === assignment.requestId);
    assert.equal(confirmedRequest.deliveredQuantity, assignment.quantity);
    assert.equal(confirmedRequest.confirmedQuantity, assignment.quantity);
    assert.equal(confirmedRequest.status, 'Delivered');
    assert.ok(stateAfterConfirmation.transactions.some((item) => item.type === 'CONFIRMED' && item.assignmentId === assignment.id));

    console.log('API workflow, request progress, urgency, inventory reconciliation and concurrent claim tests passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
}

server.once('listening', runWorkflowTest);
