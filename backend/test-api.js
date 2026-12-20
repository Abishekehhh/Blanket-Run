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

    const [arunLogin, priyaLogin] = await Promise.all([
      postJson('http://localhost:4101/api/auth/login', { role: 'volunteer', userId: 'u-vol' }),
      postJson('http://localhost:4101/api/auth/login', { role: 'volunteer', userId: 'u-vol-priya' }),
    ]);
    assert.equal(arunLogin.status, 200);
    assert.equal(arunLogin.body.user.volunteerId, 'vol-1');
    assert.equal(priyaLogin.status, 200);
    assert.equal(priyaLogin.body.user.id, 'u-vol-priya');
    assert.equal(priyaLogin.body.user.volunteerId, 'vol-11');

    const match = await request('http://localhost:4101/api/requests/req-001/match', { method: 'POST' });
    assert.equal(match.status, 200);
    assert.ok(match.body.matches.length > 0);

    const stateBeforeClaim = await request('http://localhost:4101/api/state');
    const assignment = stateBeforeClaim.body.assignments.find((item) => item.requestId === 'req-001');
    assert.ok(assignment);
    assert.equal(stateBeforeClaim.body.assignments.filter((item) => item.requestId === 'req-001').length, 1);
    const donationBeforeClaim = stateBeforeClaim.body.donations.find((item) => item.id === assignment.donationId);

    const [arunClaim, priyaClaim] = await Promise.all([
      postJson(`http://localhost:4101/api/assignments/${assignment.id}/claim`, { volunteerId: 'vol-1' }),
      postJson(`http://localhost:4101/api/assignments/${assignment.id}/claim`, { volunteerId: 'vol-11' }),
    ]);
    const claims = [arunClaim, priyaClaim];
    assert.equal(claims.filter((result) => result.status === 200).length, 1);
    assert.equal(claims.filter((result) => result.status === 409).length, 1);
    assert.match(claims.find((result) => result.status === 409).body.error, /already been claimed/i);

    const winner = claims.find((result) => result.status === 200).body;
    const stateAfterClaim = (await request('http://localhost:4101/api/state')).body;
    const savedAssignment = stateAfterClaim.assignments.find((item) => item.id === assignment.id);
    const savedDonation = stateAfterClaim.donations.find((item) => item.id === assignment.donationId);
    assert.equal(savedAssignment.status, 'Claimed');
    assert.equal(savedAssignment.volunteerId, winner.volunteerId);
    assert.equal(savedDonation.claimed, donationBeforeClaim.claimed + assignment.quantity);
    assert.equal(savedDonation.reserved, donationBeforeClaim.reserved - assignment.quantity);
    assert.equal(stateAfterClaim.transactions.filter((item) => item.type === 'CLAIMED' && item.assignmentId === assignment.id).length, 1);

    for (const status of ['Picked Up', 'In Transit', 'Delivered']) {
      const result = await request(`http://localhost:4101/api/assignments/${assignment.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      assert.equal(result.status, 200);
    }
    const confirmation = await request(`http://localhost:4101/api/assignments/${assignment.id}/confirm`, { method: 'POST' });
    assert.equal(confirmation.status, 200);

    console.log('API workflow and concurrent claim test passed');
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
