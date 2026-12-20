const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 4000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');

app.use(helmet());
app.use(cors({ origin: true }));
app.use(express.json());

const now = () => new Date().toISOString();
const uid = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
const clone = (value) => JSON.parse(JSON.stringify(value));
const INVENTORY_CATEGORIES = ['Blanket', 'Jacket', 'Sweater'];

function summarizeInventory(donations) {
  const byCategory = INVENTORY_CATEGORIES.map((category) => {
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
  return byCategory.reduce((summary, category) => ({
    total: summary.total + category.total,
    available: summary.available + category.available,
    reserved: summary.reserved + category.reserved,
    claimed: summary.claimed + category.claimed,
    delivered: summary.delivered + category.delivered,
    byCategory: [...summary.byCategory, category],
  }), { total: 0, available: 0, reserved: 0, claimed: 0, delivered: 0, byCategory: [] });
}

function withRequestProgress(request, assignments = db.assignments) {
  const requestAssignments = assignments.filter((assignment) => assignment.requestId === request.id);
  const matchedQuantity = request.fulfilledQuantity
    ?? requestAssignments.reduce((total, assignment) => total + assignment.quantity, 0);
  const deliveredQuantity = requestAssignments
    .filter((assignment) => assignment.status === 'Delivered')
    .reduce((total, assignment) => total + assignment.quantity, 0);
  const confirmedQuantity = requestAssignments
    .filter((assignment) => assignment.status === 'Delivered' && assignment.confirmed)
    .reduce((total, assignment) => total + assignment.quantity, 0);
  return { ...request, matchedQuantity, deliveredQuantity, confirmedQuantity };
}

function stateSnapshot() {
  const state = clone(db);
  state.requests = state.requests.map((request) => withRequestProgress(request, state.assignments));
  return state;
}

function haversine(a, b) {
  const toRad = (n) => (n * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function seedData() {
  const centres = [
    { id: 'cc-1', name: 'RS Puram Collection Hub', location: 'RS Puram, Coimbatore', lat: 11.0089, lng: 76.9558, status: 'Active' },
    { id: 'cc-2', name: 'Saibaba Colony Relief Centre', location: 'Saibaba Colony, Coimbatore', lat: 11.0242, lng: 76.9481, status: 'Active' },
    { id: 'cc-3', name: 'Peelamedu Community Depot', location: 'Peelamedu, Coimbatore', lat: 11.0243, lng: 77.0006, status: 'Active' },
  ];
  const shelters = [
    { id: 'sh-1', name: 'Hope Night Shelter', location: 'Gandhipuram, Coimbatore', lat: 11.0168, lng: 76.9558, capacity: 120 },
    { id: 'sh-2', name: 'Udayam Family Home', location: 'Peelamedu, Coimbatore', lat: 11.0252, lng: 77.0020, capacity: 80 },
    { id: 'sh-3', name: 'Shanti Home', location: 'Singanallur, Coimbatore', lat: 10.9979, lng: 77.0265, capacity: 65 },
    { id: 'sh-4', name: 'New Dawn Shelter', location: 'Podanur, Coimbatore', lat: 10.9608, lng: 76.9822, capacity: 90 },
  ];
  const volunteers = Array.from({ length: 11 }, (_, i) => ({
    id: `vol-${i + 1}`,
    name: ['Arun Kumar', 'Divya Raj', 'Karthik S', 'Meera N', 'Rahul Das', 'Sana Imran', 'Prakash R', 'Nila B', 'Vijay M', 'Ishaan P', 'Priya Sharma'][i],
    phone: `+91 98765 ${String(4321 + i).padStart(5, '0')}`,
    status: 'Active',
  }));
  const donations = [
    { id: 'don-001', category: 'Blanket', quantity: 100, available: 100, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-1', centreName: centres[0].name, location: centres[0].location, dateReceived: '2026-12-18', status: 'Available' },
    { id: 'don-002', category: 'Jacket', quantity: 60, available: 60, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-1', centreName: centres[0].name, location: centres[0].location, dateReceived: '2026-12-17', status: 'Available' },
    { id: 'don-003', category: 'Sweater', quantity: 45, available: 45, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-1', centreName: centres[0].name, location: centres[0].location, dateReceived: '2026-12-16', status: 'Available' },
    { id: 'don-004', category: 'Blanket', quantity: 75, available: 75, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-2', centreName: centres[1].name, location: centres[1].location, dateReceived: '2026-12-15', status: 'Available' },
    { id: 'don-005', category: 'Jacket', quantity: 35, available: 35, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-2', centreName: centres[1].name, location: centres[1].location, dateReceived: '2026-12-14', status: 'Available' },
    { id: 'don-006', category: 'Sweater', quantity: 55, available: 55, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-2', centreName: centres[1].name, location: centres[1].location, dateReceived: '2026-12-13', status: 'Available' },
    { id: 'don-007', category: 'Blanket', quantity: 90, available: 90, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-3', centreName: centres[2].name, location: centres[2].location, dateReceived: '2026-12-12', status: 'Available' },
    { id: 'don-008', category: 'Jacket', quantity: 80, available: 80, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-3', centreName: centres[2].name, location: centres[2].location, dateReceived: '2026-12-11', status: 'Available' },
    { id: 'don-009', category: 'Sweater', quantity: 40, available: 40, reserved: 0, claimed: 0, delivered: 0, centreId: 'cc-3', centreName: centres[2].name, location: centres[2].location, dateReceived: '2026-12-10', status: 'Available' },
  ];
  const requests = [
    { id: 'req-001', shelterId: 'sh-1', shelterName: shelters[0].name, category: 'Blanket', quantity: 40, urgency: 'Critical', location: shelters[0].location, requestDate: '2026-12-20', fulfilledQuantity: 0, status: 'Pending', matches: [] },
    { id: 'req-002', shelterId: 'sh-2', shelterName: shelters[1].name, category: 'Jacket', quantity: 30, urgency: 'High', location: shelters[1].location, requestDate: '2026-12-19', fulfilledQuantity: 0, status: 'Pending', matches: [] },
    { id: 'req-003', shelterId: 'sh-3', shelterName: shelters[2].name, category: 'Sweater', quantity: 25, urgency: 'Critical', location: shelters[2].location, requestDate: '2026-12-18', fulfilledQuantity: 0, status: 'Pending', matches: [] },
    { id: 'req-004', shelterId: 'sh-4', shelterName: shelters[3].name, category: 'Blanket', quantity: 55, urgency: 'Normal', location: shelters[3].location, requestDate: '2026-12-17', fulfilledQuantity: 0, status: 'Pending', matches: [] },
  ];
  const assignments = [];
  const transactions = donations.map((d) => ({
    id: uid('txn'), donationId: d.id, type: 'DONATED', quantity: d.quantity,
    from: d.centreName, timestamp: d.dateReceived,
  }));
  return { centres, shelters, volunteers, donations, requests, assignments, transactions,
    users: [
      { id: 'u-admin', name: 'Platform Admin', role: 'admin' },
      { id: 'u-cc', name: 'RS Puram Centre', role: 'collection', centreId: 'cc-1' },
      { id: 'u-sh', name: 'Hope Night Shelter', role: 'shelter', shelterId: 'sh-1' },
      { id: 'u-vol', name: 'Arun Kumar', role: 'volunteer', volunteerId: 'vol-1' },
      { id: 'u-vol-priya', name: 'Priya Sharma', role: 'volunteer', volunteerId: 'vol-11' },
    ],
  };
}

let db;
if (fs.existsSync(DATA_FILE)) {
  db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} else {
  db = seedData();
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

function save(state = db) {
  const temporaryFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(state, null, 2));
  fs.renameSync(temporaryFile, DATA_FILE);
}

function ensureDemoVolunteer() {
  let changed = false;
  if (!db.volunteers.some((volunteer) => volunteer.id === 'vol-11')) {
    db.volunteers.push({
      id: 'vol-11',
      name: 'Priya Sharma',
      phone: '+91 98765 04331',
      status: 'Active',
    });
    changed = true;
  }
  if (!db.users.some((user) => user.id === 'u-vol-priya')) {
    db.users.push({
      id: 'u-vol-priya',
      name: 'Priya Sharma',
      role: 'volunteer',
      volunteerId: 'vol-11',
    });
    changed = true;
  }
  if (changed) save();
}

ensureDemoVolunteer();

function activity(donationId, type, quantity, assignmentId, details = {}) {
  db.transactions.unshift({
    id: uid('txn'), donationId, assignmentId, type, quantity,
    timestamp: now(), ...details,
  });
}

app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'local', timestamp: now() }));

app.post('/api/auth/login', (req, res) => {
  const role = String(req.body.role || '').toLowerCase();
  const user = role === 'volunteer' && req.body.userId
    ? db.users.find((u) => u.role === role && u.id === req.body.userId)
    : db.users.find((u) => u.role === role);
  if (!user) return res.status(400).json({ error: 'Choose a valid role.' });
  res.json({ token: `local-${role}-${user.id}`, user });
});

app.get('/api/state', (_req, res) => res.json(stateSnapshot()));

app.get('/api/dashboard', (_req, res) => {
  const activeRequests = db.requests.filter((r) => r.status !== 'Delivered' && r.status !== 'Cancelled').length;
  const pendingDeliveries = db.assignments.filter((a) => ['Available', 'Claimed', 'Picked Up', 'In Transit'].includes(a.status)).length;
  const completedDeliveries = db.assignments.filter((a) => a.status === 'Delivered').length;
  const inventory = summarizeInventory(db.donations);
  const inventoryByCentre = Object.fromEntries(db.centres.map((centre) => [
    centre.id,
    summarizeInventory(db.donations.filter((donation) => donation.centreId === centre.id)),
  ]));
  res.json({
    totalDonations: inventory.total,
    inventoryTotals: {
      total: inventory.total,
      available: inventory.available,
      reserved: inventory.reserved,
      claimed: inventory.claimed,
      delivered: inventory.delivered,
    },
    inventoryByCentre,
    totalShelters: db.shelters.length,
    totalVolunteers: db.volunteers.length,
    activeRequests,
    pendingDeliveries,
    completedDeliveries,
    criticalRequests: db.requests.filter((r) => r.urgency === 'Critical' && r.status !== 'Delivered').length,
    inventoryByCategory: inventory.byCategory,
  });
});

app.post('/api/donations', (req, res) => {
  const { category, quantity, centreId } = req.body;
  const qty = Number(quantity);
  if (!['Blanket', 'Jacket', 'Sweater'].includes(category) || !Number.isInteger(qty) || qty < 1) {
    return res.status(400).json({ error: 'Category and a positive whole-number quantity are required.' });
  }
  const centre = db.centres.find((c) => c.id === centreId);
  if (!centre) return res.status(400).json({ error: 'Collection centre is required.' });
  const donation = {
    id: uid('don'), category, quantity: qty, available: qty, reserved: 0, claimed: 0, delivered: 0,
    centreId: centre.id, centreName: centre.name, location: centre.location,
    dateReceived: new Date().toISOString().slice(0, 10), status: 'Available',
  };
  db.donations.unshift(donation);
  activity(donation.id, 'DONATED', qty, null, { to: centre.name });
  save();
  res.status(201).json(donation);
});

app.patch('/api/donations/:id', (req, res) => {
  const donation = db.donations.find((d) => d.id === req.params.id);
  if (!donation) return res.status(404).json({ error: 'Donation not found.' });
  const used = donation.reserved + donation.claimed + donation.delivered;
  if (req.body.quantity !== undefined) {
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < used) return res.status(400).json({ error: `Quantity cannot be less than already committed stock (${used}).` });
    donation.quantity = quantity;
    donation.available = quantity - used;
  }
  if (req.body.category) donation.category = req.body.category;
  save();
  res.json(donation);
});

app.post('/api/shelters', (req, res) => {
  const { name, location } = req.body;
  if (!name || !location) return res.status(400).json({ error: 'Shelter name and location are required.' });
  const shelter = { id: uid('sh'), name, location, lat: 11.0168, lng: 76.9558, capacity: Number(req.body.capacity) || 50 };
  db.shelters.push(shelter);
  save();
  res.status(201).json(shelter);
});

app.post('/api/requests', (req, res) => {
  const { shelterId, category, quantity, urgency } = req.body;
  const qty = Number(quantity);
  const shelter = db.shelters.find((s) => s.id === shelterId);
  if (!shelter || !['Blanket', 'Jacket', 'Sweater'].includes(category) ||
      !Number.isInteger(qty) || qty < 1 || !['Critical', 'High', 'Normal'].includes(urgency)) {
    return res.status(400).json({ error: 'Valid shelter, category, urgency and quantity are required.' });
  }
  const request = {
    id: uid('req'), shelterId, shelterName: shelter.name, category, quantity: qty,
    urgency, location: shelter.location, requestDate: new Date().toISOString().slice(0, 10),
    fulfilledQuantity: 0, status: 'Pending', matches: [],
  };
  db.requests.unshift(request);
  save();
  res.status(201).json(request);
});

app.patch('/api/requests/:id', (req, res) => {
  const request = db.requests.find((r) => r.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  if (req.body.status === 'Cancelled') request.status = 'Cancelled';
  if (req.body.quantity !== undefined) {
    const qty = Number(req.body.quantity);
    if (!Number.isInteger(qty) || qty < request.fulfilledQuantity) return res.status(400).json({ error: 'Quantity cannot be below fulfilled quantity.' });
    request.quantity = qty;
  }
  if (req.body.category) request.category = req.body.category;
  if (req.body.urgency) request.urgency = req.body.urgency;
  save();
  res.json(request);
});

app.post('/api/requests/:id/match', (req, res) => {
  const request = db.requests.find((r) => r.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  if (request.status === 'Cancelled') return res.status(400).json({ error: 'Cancelled requests cannot be matched.' });
  const shelter = db.shelters.find((s) => s.id === request.shelterId);
  const urgencyWeight = { Critical: 35, High: 20, Normal: 10 }[request.urgency];
  let remaining = request.quantity - request.fulfilledQuantity;
  const matches = [];

  const candidates = db.donations
    .filter((d) => d.category === request.category && d.available > 0)
    .map((d) => {
      const centre = db.centres.find((c) => c.id === d.centreId);
      const distance = centre && shelter ? haversine(centre, shelter) : 999;
      const distanceScore = Math.max(0, 40 - distance);
      const stockScore = Math.min(30, d.available / Math.max(1, request.quantity) * 30);
      const score = stockScore + distanceScore + urgencyWeight;
      return { donation: d, centre, distance, score };
    })
    .sort((a, b) => b.score - a.score);

  for (const candidate of candidates) {
    if (remaining <= 0) break;
    const qty = Math.min(remaining, candidate.donation.available);
    candidate.donation.available -= qty;
    candidate.donation.reserved += qty;
    candidate.donation.status = candidate.donation.available === 0 ? 'Fully Reserved' : 'Available';
    const assignment = {
      id: uid('asg'), requestId: request.id, shelterId: request.shelterId,
      shelterName: request.shelterName, shelterLocation: request.location,
      donationId: candidate.donation.id, centreId: candidate.donation.centreId,
      centreName: candidate.donation.centreName, centreLocation: candidate.donation.location,
      category: request.category, urgency: request.urgency, quantity: qty, status: 'Available',
      volunteerId: null, volunteerName: null, confirmed: false,
      createdAt: now(), history: [{ status: 'Available', timestamp: now() }],
    };
    db.assignments.unshift(assignment);
    remaining -= qty;
    request.fulfilledQuantity += qty;
    matches.push({
      donationId: candidate.donation.id, centreName: candidate.donation.centreName,
      quantity: qty, distanceKm: Number(candidate.distance.toFixed(1)),
      score: Math.round(candidate.score), breakdown: { availability: 30, urgency: urgencyWeight, proximity: 40 },
    });
    activity(candidate.donation.id, 'RESERVED', qty, assignment.id, { requestId: request.id });
  }

  request.matches = matches;
  request.status = remaining === 0 ? 'Matched' : 'Partial';
  save();
  res.json({ request: withRequestProgress(request), matches, remaining });
});

app.post('/api/assignments/:id/claim', (req, res) => {
  const state = clone(db);
  const assignment = state.assignments.find((a) => a.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  if (assignment.status !== 'Available') {
    return res.status(409).json({ error: 'This pickup has already been claimed by another volunteer.' });
  }
  const volunteer = state.volunteers.find((v) => v.id === (req.body.volunteerId || 'vol-1'));
  if (!volunteer) return res.status(400).json({ error: 'Volunteer is required.' });
  const donation = state.donations.find((d) => d.id === assignment.donationId);
  if (!donation || donation.reserved < assignment.quantity) return res.status(409).json({ error: 'Stock is no longer available.' });

  donation.reserved -= assignment.quantity;
  donation.claimed += assignment.quantity;
  assignment.status = 'Claimed';
  assignment.volunteerId = volunteer.id;
  assignment.volunteerName = volunteer.name;
  assignment.claimedAt = now();
  assignment.history.push({ status: 'Claimed', timestamp: now() });
  state.transactions.unshift({
    id: uid('txn'), donationId: donation.id, assignmentId: assignment.id,
    type: 'CLAIMED', quantity: assignment.quantity, timestamp: now(),
    volunteerId: volunteer.id,
  });

  // This conditional transaction is synchronous; persist the whole snapshot before committing it in memory.
  save(state);
  db = state;
  res.json(assignment);
});

app.patch('/api/assignments/:id/status', (req, res) => {
  const assignment = db.assignments.find((a) => a.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  const allowed = ['Claimed', 'Picked Up', 'In Transit', 'Delivered'];
  const status = req.body.status;
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid delivery status.' });
  const currentIndex = allowed.indexOf(assignment.status);
  const nextIndex = allowed.indexOf(status);
  if (assignment.status === 'Available') return res.status(409).json({ error: 'Claim the pickup before updating delivery.' });
  if (status !== 'Delivered' && nextIndex !== currentIndex + 1) return res.status(400).json({ error: 'Statuses must progress in order.' });

  if (status === 'Delivered') {
    if (assignment.status !== 'In Transit') return res.status(400).json({ error: 'Delivery can be completed only after In Transit.' });
    const donation = db.donations.find((d) => d.id === assignment.donationId);
    donation.claimed -= assignment.quantity;
    donation.delivered += assignment.quantity;
  }
  assignment.status = status;
  assignment.history.push({ status, timestamp: now() });
  activity(assignment.donationId, status === 'Delivered' ? 'DELIVERED' : 'STATUS_UPDATE', assignment.quantity, assignment.id, { status });
  if (status === 'Delivered') {
    const request = db.requests.find((r) => r.id === assignment.requestId);
    if (request && request.status !== 'Cancelled') request.status = 'In Delivery';
  }
  save();
  res.json(assignment);
});

app.post('/api/assignments/:id/confirm', (req, res) => {
  const assignment = db.assignments.find((a) => a.id === req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  if (assignment.status !== 'Delivered') return res.status(400).json({ error: 'Only delivered donations can be confirmed.' });
  assignment.confirmed = true;
  assignment.confirmedAt = now();
  const request = db.requests.find((r) => r.id === assignment.requestId);
  const requestAssignments = db.assignments.filter((a) => a.requestId === assignment.requestId);
  if (request && requestAssignments.every((a) => a.confirmed)) {
    const progress = withRequestProgress(request, db.assignments);
    request.status = progress.confirmedQuantity >= request.quantity ? 'Delivered' : 'Partial';
  }
  activity(assignment.donationId, 'CONFIRMED', assignment.quantity, assignment.id);
  save();
  res.json(assignment);
});

app.get('/api/transactions', (_req, res) => res.json(db.transactions));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

const server = app.listen(PORT, () => console.log(`Blanket Run API listening on http://localhost:${PORT}`));

module.exports = server;
