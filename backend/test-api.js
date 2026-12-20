const assert = require('assert');
const fs = require('fs');
const path = require('path');
const net = require('net');

const testFile = path.join(__dirname, 'test-data.json');
if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
process.env.DATA_FILE = testFile;
process.env.PORT = '4101';

require('./server');

setTimeout(async () => {
  try {
    const get = async (url, options = {}) => {
      const response = await fetch(url, options);
      const body = await response.json();
      return { response, body };
    };
    let result = await get('http://localhost:4101/api/requests/req-001/match', { method: 'POST' });
    assert.equal(result.response.status, 200);
    assert.ok(result.body.matches.length > 0);

    const assignmentId = result.body.request.matches[0].donationId
      ? (await get('http://localhost:4101/api/state')).body.assignments.find((a) => a.requestId === 'req-001').id
      : null;

    result = await get(`http://localhost:4101/api/assignments/${assignmentId}/claim`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ volunteerId: 'vol-1' }),
    });
    assert.equal(result.response.status, 200);

    result = await get(`http://localhost:4101/api/assignments/${assignmentId}/claim`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ volunteerId: 'vol-2' }),
    });
    assert.equal(result.response.status, 409);

    for (const status of ['Picked Up', 'In Transit', 'Delivered']) {
      result = await get(`http://localhost:4101/api/assignments/${assignmentId}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      assert.equal(result.response.status, 200);
    }
    result = await get(`http://localhost:4101/api/assignments/${assignmentId}/confirm`, { method: 'POST' });
    assert.equal(result.response.status, 200);

    console.log('API workflow test passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    process.exit(process.exitCode || 0);
  }
}, 300);
