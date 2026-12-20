import { useEffect, useState } from 'react'
import {
  AlertCircle, ArrowRight, BarChart3, Bell, CheckCircle2, ChevronRight,
  ClipboardList, HeartHandshake, Home,
  LayoutDashboard, LogOut, MapPin, Menu, Package, Plus, Send,
  ShieldCheck, Truck, Users, Warehouse, X,
} from 'lucide-react'
import { getVolunteerMetrics } from './dashboardMetrics.js'
import { getActivityDescription, getAssignmentUrgency, getPendingPickups } from './dashboardData.js'
import { dashboardNavigation, getDashboardPage } from './dashboardNavigation.js'
import './App.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
const dashboardPageLabels = {
  overview: 'Overview',
  donations: 'Donations',
  requests: 'Requests',
  deliveries: 'Deliveries',
  'available-tasks': 'Available tasks',
  'my-assignments': 'My assignments',
  inventory: 'Inventory',
  operations: 'Operations',
}

function activePageLabel(page) {
  return dashboardPageLabels[page] || dashboardPageLabels.overview
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.error || 'Something went wrong.')
  return body
}

function App() {
  const [page, setPage] = useState('landing')
  const [user, setUser] = useState(null)
  const [data, setData] = useState(null)
  const [dashboard, setDashboard] = useState(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [loading, setLoading] = useState(true)

  const notify = (message, type = 'success') => {
    setToast({ message, type })
    window.setTimeout(() => setToast(null), 3200)
  }

  const refresh = async () => {
    try {
      const [state, stats] = await Promise.all([api('/state'), api('/dashboard')])
      setData(state)
      setDashboard(stats)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { refresh() }, [])

  const login = async (role, userId) => {
    try {
      const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ role, userId }) })
      setUser(result.user)
      setPage('dashboard')
      setLoginOpen(false)
      await refresh()
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  const logout = () => {
    setUser(null)
    setPage('landing')
  }

  return (
    <>
      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {toast.message}
        </div>
      )}
      {page === 'landing'
        ? <Landing dashboard={dashboard} onLogin={() => setLoginOpen(true)} />
        : <DashboardShell
            user={user} data={data} dashboard={dashboard} refresh={refresh}
            loading={loading} notify={notify} onLogout={logout}
          />}
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} onLogin={login} />}
    </>
  )
}

function Landing({ dashboard, onLogin }) {
  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  return (
    <div className="landing">
      <header className="nav">
        <button className="brand" onClick={() => scrollTo('top')}>
          <span className="brand-mark"><HeartHandshake size={21} /></span>
          <span>Blanket <b>Run</b></span>
        </button>
        <nav>
          <button onClick={() => scrollTo('how')}>How it works</button>
          <button onClick={() => scrollTo('benefits')}>For partners</button>
          <button onClick={() => scrollTo('impact')}>Impact</button>
        </nav>
        <button className="nav-login" onClick={onLogin}>Sign in <ArrowRight size={16} /></button>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span /> WARMTH THAT MOVES</div>
            <h1>Every blanket deserves <em>a warm journey.</em></h1>
            <p>Blanket Run connects donation centres, shelters and volunteers to deliver winter essentials exactly where they are needed most.</p>
            <div className="hero-actions">
              <button className="primary-btn" onClick={onLogin}>Get started <ArrowRight size={17} /></button>
              <button className="text-btn" onClick={() => scrollTo('how')}>See how it works <ChevronRight size={16} /></button>
            </div>
            <div className="trust-row">
              <div className="avatar-stack"><span>A</span><span>D</span><span>M</span></div>
              <div><strong>Coimbatore-wide network</strong><small>Centres · shelters · volunteers</small></div>
            </div>
          </div>
          <div className="hero-visual" aria-label="Donation delivery illustration">
            <div className="visual-card">
              <div className="visual-header">
                <div><span>Live delivery</span><b>North Zone</b></div>
                <Truck size={22} />
              </div>
              <div className="route">
                <div className="route-line"><span /></div>
                <div className="route-point collection"><Warehouse size={18} /><b>Collection centre</b><small>RS Puram</small></div>
                <div className="route-point truck"><Truck size={21} /><b>Volunteer on route</b><small>12 min away</small></div>
                <div className="route-point shelter"><Home size={18} /><b>Hope Shelter</b><small>40 blankets needed</small></div>
              </div>
            </div>
          </div>
        </section>

        <section className="impact-strip" id="impact">
          <div><strong>{dashboard?.totalDonations?.toLocaleString() || '0'}+</strong><span>items donated</span></div>
          <div><strong>{dashboard?.totalShelters || '0'}</strong><span>shelters supported</span></div>
          <div><strong>{dashboard?.totalVolunteers || '0'}</strong><span>active volunteers</span></div>
          <div><strong>{dashboard?.completedDeliveries || '0'}</strong><span>deliveries complete</span></div>
        </section>

        <section className="how-section" id="how">
          <div className="section-heading">
            <div className="eyebrow"><span /> SIMPLE BY DESIGN</div>
            <h2>Warmth in four simple steps</h2>
          </div>
          <div className="steps">
            {[
              [Package, '01', 'Donate', 'Collection centres add blankets, jackets and sweaters to live inventory.'],
              [ClipboardList, '02', 'Request', 'Shelters submit urgent needs with location and quantity.'],
              [Truck, '03', 'Match', 'Smart routing finds the best available stock without over-allocation.'],
              [HeartHandshake, '04', 'Deliver', 'Volunteers claim, track and confirm every completed handoff.'],
            ].map(([Icon, num, title, text]) => (
              <article key={title}>
                <span className="step-number">{num}</span>
                <div className="step-icon"><Icon size={24} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="benefits" id="benefits">
          <article><div className="benefit-icon"><Warehouse size={25} /></div><h3>For collection centres</h3><p>Keep inventory accurate and distribute every donation with confidence.</p></article>
          <article><div className="benefit-icon"><Users size={25} /></div><h3>For volunteers</h3><p>Find nearby tasks, avoid duplicate claims and report progress in one tap.</p></article>
          <article><div className="benefit-icon"><Home size={25} /></div><h3>For shelters</h3><p>Raise urgent needs, see matched stock and confirm deliveries instantly.</p></article>
        </section>
      </main>
    </div>
  )
}

function LoginModal({ onClose, onLogin }) {
  const roles = [
    ['collection', 'collection', null, Warehouse, 'Collection centre', 'Manage donations and inventory'],
    ['shelter', 'shelter', null, Home, 'Shelter', 'Create requests and confirm delivery'],
    ['volunteer-arun', 'volunteer', 'u-vol', Truck, 'Arun Kumar', 'Volunteer demo account'],
    ['volunteer-priya', 'volunteer', 'u-vol-priya', Truck, 'Priya Sharma', 'Volunteer demo account'],
    ['admin', 'admin', null, ShieldCheck, 'Admin', 'Monitor operations and distribution'],
  ]
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="login-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <div className="login-brand"><HeartHandshake size={24} /></div>
        <h2>Welcome to Blanket Run</h2>
        <p>Choose a demo role to enter the workspace.</p>
        <div className="role-grid">
          {roles.map(([key, role, userId, Icon, title, text]) => (
            <button key={key} onClick={() => onLogin(role, userId)}>
              <Icon size={22} /><span><strong>{title}</strong><small>{text}</small></span><ChevronRight size={16} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function DashboardShell({ user, data, dashboard, refresh, loading, notify, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const roleLabels = { collection: 'Collection Centre', shelter: 'Shelter', volunteer: 'Volunteer', admin: 'Administrator' }
  const navItems = dashboardNavigation[user.role] || dashboardNavigation.admin
  const [active, setActive] = useState('Overview')
  const activePage = getDashboardPage(user.role, active)

  const run = async (promise, message) => {
    try { await promise; await refresh(); notify(message) }
    catch (error) { notify(error.message, 'error') }
  }

  return (
    <div className="app-shell">
      <aside id="app-sidebar" className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <button className="brand dashboard-brand" onClick={() => setActive('Overview')}>
          <span className="brand-mark"><HeartHandshake size={21} /></span>
          <span>Blanket <b>Run</b></span>
        </button>
        <div className="role-label">{roleLabels[user.role]}</div>
        <nav>
          {navItems.map(({ label, page }) => {
            const Icon = {
              Overview: LayoutDashboard,
              Donations: Package,
              Requests: ClipboardList,
              Deliveries: Truck,
              'Available tasks': Truck,
              'My assignments': Send,
              Inventory: Package,
              Operations: BarChart3,
            }[label]
            return (
              <button
                key={page}
                className={active === label ? 'active' : ''}
                aria-current={active === label ? 'page' : undefined}
                onClick={() => { setActive(label); setMenuOpen(false) }}
              >
                <Icon size={18} /> {label}
              </button>
            )
          })}
        </nav>
        <button className="logout" onClick={onLogout}><LogOut size={17} /> Sign out</button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <button
            className="menu-btn"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMenuOpen(!menuOpen)}
          ><Menu size={20} /></button>
          <div className="page-title"><span>{roleLabels[user.role]} workspace</span><strong>{active}</strong></div>
          <div className="top-actions">
            <button
              className="icon-btn"
              aria-label="Recent activity notifications"
              aria-expanded={notificationsOpen}
              aria-controls="notification-panel"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
            ><Bell size={18} /></button>
            <div className="profile"><span>{user.name.charAt(0)}</span><div><strong>{user.name}</strong><small>{roleLabels[user.role]}</small></div></div>
          </div>
          {notificationsOpen && <NotificationsPanel data={data} onClose={() => setNotificationsOpen(false)} />}
        </header>

        {loading && !data ? <div className="loading">Loading workspace...</div> :
          user.role === 'admin' ? <AdminDashboard data={data} dashboard={dashboard} page={activePage} /> :
          user.role === 'collection' ? <CollectionDashboard user={user} data={data} dashboard={dashboard} run={run} page={activePage} /> :
          user.role === 'shelter' ? <ShelterDashboard user={user} data={data} dashboard={dashboard} run={run} page={activePage} /> :
          <VolunteerDashboard user={user} data={data} dashboard={dashboard} run={run} page={activePage} />}
      </section>
    </div>
  )
}

function NotificationsPanel({ data, onClose }) {
  const transactions = data?.transactions?.slice(0, 8) || []

  return (
    <aside id="notification-panel" className="notification-panel" aria-label="Recent activity">
      <div className="notification-heading">
        <div><span>Activity feed</span><h2>Recent updates</h2></div>
        <button className="notification-close" aria-label="Close activity panel" onClick={onClose}><X size={16} /></button>
      </div>
      {transactions.length === 0 ? <EmptyState text="No activity recorded yet." /> : (
        <ul>
          {transactions.map((transaction) => (
            <li key={transaction.id}>
              <strong>{getActivityDescription(transaction, data)}</strong>
              <time dateTime={transaction.timestamp}>
                {new Date(transaction.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

function StatCards({ items }) {
  return <div className={`stat-grid ${items.length === 5 ? 'five' : ''}`}>{items.map(([label, value, Icon, tone]) => (
    <article className="stat-card" key={label}><div className={`stat-icon ${tone}`}><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong></div></article>
  ))}</div>
}

function CollectionDashboard({ user, data, dashboard, run, page }) {
  const [form, setForm] = useState({ category: 'Blanket', quantity: '', centreId: user.centreId || 'cc-1' })
  const centreId = user.centreId || 'cc-1'
  const centre = data?.centres.find((item) => item.id === centreId)
  const donations = data?.donations.filter((d) => d.centreId === centreId) || []
  const assignments = data?.assignments || []
  const openRequests = data?.requests.filter((r) => !['Delivered', 'Cancelled'].includes(r.status)) || []
  const centreInventory = dashboard?.inventoryByCentre?.[centreId]
  const total = centreInventory?.total || 0
  const available = centreInventory?.available || 0
  const reserved = centreInventory?.reserved || 0
  const claimed = centreInventory?.claimed || 0
  const delivered = centreInventory?.delivered || 0

  const addDonation = (event) => {
    event.preventDefault()
    run(api('/donations', { method: 'POST', body: JSON.stringify(form) }), 'Donation inventory added')
  }

  const editQuantity = (donation) => {
    const quantity = window.prompt('Update total quantity', donation.quantity)
    if (quantity === null) return
    run(api(`/donations/${donation.id}`, { method: 'PATCH', body: JSON.stringify({ quantity: Number(quantity) }) }), 'Donation updated')
  }

  return (
    <main className="dashboard-main">
      <div className="welcome-row"><div><span>Collection centre · {activePageLabel(page)}</span><h1>{page === 'overview' ? 'Good morning, Centre Team' : activePageLabel(page)}</h1></div></div>
      {page === 'overview' && <>
        <StatCards items={[
          ['Total donated', total, Package, 'teal'], ['Available', available, Warehouse, 'orange'],
          ['Reserved', reserved, ClipboardList, 'blue'], ['Claimed', claimed, Truck, 'orange'],
          ['Delivered', delivered, CheckCircle2, 'green'],
        ]} />
        <InventorySummary
          summary={centreInventory}
          title="Stock movement"
          scope={`${centre?.name || 'This centre'} · centre inventory`}
        />
        <PickupOverview assignments={assignments} centreId={centreId} />
        <section className="panel">
          <div className="panel-title"><div><span>Collection centre</span><h2>Centre details</h2></div></div>
          <div className="detail-card"><MapPin size={20} /><div><strong>{centre?.name}</strong><small>{centre?.location}</small></div></div>
        </section>
      </>}
      {page === 'donations' && <>
        <section className="panel">
          <div className="panel-title"><div><span>Inventory</span><h2>Add a donation</h2></div></div>
          <form className="inline-form" onSubmit={addDonation}>
            <label>Item category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Blanket</option><option>Jacket</option><option>Sweater</option></select></label>
            <label>Quantity<input type="number" min="1" placeholder="e.g. 100" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label>
            <button className="primary-btn" type="submit"><Plus size={16} /> Add donation</button>
          </form>
        </section>
        <section className="panel table-panel">
          <div className="panel-title"><div><span>Records</span><h2>Donation inventory</h2></div></div>
          {donations.length === 0 ? <EmptyState text="No donations recorded at this centre." /> :
            <Table headers={['Donation', 'Item', 'Quantity', 'Available', 'Reserved', 'Claimed', 'Delivered', 'Action']}>
              {donations.map((d) => <tr key={d.id}><td><b>{d.id}</b></td><td>{d.category}</td><td>{d.quantity}</td><td>{d.available}</td><td>{d.reserved}</td><td>{d.claimed}</td><td>{d.delivered}</td><td><button className="small-btn" onClick={() => editQuantity(d)}>Edit</button></td></tr>)}
            </Table>}
        </section>
      </>}
      {page === 'requests' && <>
        <PickupOverview assignments={assignments} centreId={centreId} />
        <section className="panel table-panel">
          <div className="panel-title"><div><span>Network demand</span><h2>Open shelter requests</h2></div></div>
          {openRequests.length === 0 ? <EmptyState text="There are no open shelter requests." /> :
            <Table headers={['Request', 'Shelter', 'Item', 'Quantity', 'Matched', 'Urgency', 'Status']}>
              {openRequests.map((request) => <tr key={request.id}><td><b>{request.id}</b></td><td>{request.shelterName}</td><td>{request.category}</td><td>{request.quantity}</td><td>{request.matchedQuantity ?? request.fulfilledQuantity ?? 0}</td><td><Urgency value={request.urgency || 'Not recorded'} /></td><td><Status value={request.status} /></td></tr>)}
            </Table>}
        </section>
      </>}
    </main>
  )
}

function PickupOverview({ assignments, centreId }) {
  const pending = getPendingPickups(assignments, centreId)
  return (
    <section className="panel table-panel">
      <div className="panel-title"><div><span>Collection centre</span><h2>Pending pickups</h2></div></div>
      {pending.length === 0 ? <EmptyState text="No pending pickups at this centre." /> :
        <Table headers={['Assignment', 'Shelter', 'Item', 'Quantity', 'Volunteer', 'Status']}>
          {pending.map((assignment) => <tr key={assignment.id}>
            <td><b>{assignment.id}</b></td><td>{assignment.shelterName}</td><td>{assignment.category}</td>
            <td>{assignment.quantity}</td><td>{assignment.volunteerName || 'Unclaimed'}</td><td><Status value={assignment.status} /></td>
          </tr>)}
        </Table>}
    </section>
  )
}

function ShelterDashboard({ user, data, dashboard, run, page }) {
  const shelterId = user.shelterId || 'sh-1'
  const shelter = data?.shelters.find((s) => s.id === shelterId)
  const [form, setForm] = useState({ shelterId, category: 'Blanket', quantity: '', urgency: 'Critical' })
  const requests = data?.requests.filter((r) => r.shelterId === shelterId) || []
  const assignments = data?.assignments.filter((a) => a.shelterId === shelterId) || []

  const submitRequest = (event) => {
    event.preventDefault()
    run(api('/requests', { method: 'POST', body: JSON.stringify(form) }), 'Shelter request submitted')
  }

  return (
    <main className="dashboard-main">
      <div className="welcome-row"><div><span>Shelter · {activePageLabel(page)}</span><h1>{shelter?.name || 'Shelter'}</h1></div></div>
      {page === 'overview' && <>
        <StatCards items={[
          ['Active requests', requests.filter((r) => !['Delivered', 'Cancelled'].includes(r.status)).length, ClipboardList, 'orange'],
          ['Matched / reserved', requests.reduce((sum, r) => sum + (r.matchedQuantity ?? r.fulfilledQuantity ?? 0), 0), Package, 'blue'],
          ['Actually delivered', requests.reduce((sum, r) => sum + (r.deliveredQuantity || 0), 0), Truck, 'teal'],
          ['Receipt confirmed', requests.reduce((sum, r) => sum + (r.confirmedQuantity || 0), 0), CheckCircle2, 'green'],
        ]} />
        <InventorySummary
          summary={{ ...dashboard?.inventoryTotals, byCategory: dashboard?.inventoryByCategory }}
          title="Network inventory"
          scope="All collection centres"
        />
        <section className="panel">
          <div className="panel-title"><div><span>Location</span><h2>Shelter details</h2></div></div>
          <div className="detail-card"><MapPin size={20} /><div><strong>{shelter?.location}</strong><small>Capacity: {shelter?.capacity} people</small></div></div>
        </section>
      </>}
      {page === 'requests' && <>
        <section className="panel">
          <div className="panel-title"><div><span>New need</span><h2>Submit a request</h2></div></div>
          <form className="request-form" onSubmit={submitRequest}>
            <label>Item category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Blanket</option><option>Jacket</option><option>Sweater</option></select></label>
            <label>Quantity<input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label>
            <label>Urgency<select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}><option>Critical</option><option>High</option><option>Normal</option></select></label>
            <button className="primary-btn" type="submit"><Send size={16} /> Submit request</button>
          </form>
        </section>
        <section className="panel table-panel">
          <div className="panel-title"><div><span>Needs</span><h2>Donation requests</h2></div></div>
          {requests.length === 0 ? <EmptyState text="No requests submitted yet." /> :
            <Table headers={['Request', 'Item', 'Requested', 'Matched / reserved', 'Delivered', 'Received', 'Urgency', 'Status', 'Action']}>
              {requests.map((r) => <tr key={r.id}>
                <td><b>{r.id}</b></td><td>{r.category}</td><td>{r.quantity}</td>
                <td>{r.matchedQuantity ?? r.fulfilledQuantity ?? 0}</td><td>{r.deliveredQuantity || 0}</td><td>{r.confirmedQuantity || 0}</td>
                <td><Urgency value={r.urgency || 'Not recorded'} /></td><td><Status value={r.status} /></td><td>
                  {r.status === 'Pending' || r.status === 'Partial' ? <button className="small-btn" onClick={() => run(api(`/requests/${r.id}/match`, { method: 'POST' }), 'Smart matching completed')}>Match</button> :
                    r.status === 'Delivered' ? <span className="muted">Complete</span> : <span className="muted">—</span>}
                </td>
              </tr>)}
            </Table>}
        </section>
      </>}
      {page === 'deliveries' && <section className="panel table-panel">
        <div className="panel-title"><div><span>Tracking</span><h2>Incoming deliveries</h2></div></div>
        {assignments.length === 0 ? <EmptyState text="There are no incoming deliveries yet." /> :
          <Table headers={['Pickup', 'Centre', 'Item', 'Quantity', 'Delivery status', 'Shelter receipt']}>
            {assignments.map((a) => <tr key={a.id}>
              <td><b>{a.id}</b></td><td>{a.centreName}</td><td>{a.category}</td><td>{a.quantity}</td><td><Status value={a.status} /></td>
              <td>{a.status === 'Delivered' && !a.confirmed ? <button className="small-btn" onClick={() => run(api(`/assignments/${a.id}/confirm`, { method: 'POST' }), 'Receipt confirmed')}>Confirm receipt</button> : a.confirmed ? <span className="confirmed">Confirmed</span> : <span className="muted">Awaiting delivery</span>}</td>
            </tr>)}
          </Table>}
      </section>}
    </main>
  )
}

function VolunteerDashboard({ user, data, dashboard, run, page }) {
  const volunteerId = user.volunteerId || 'vol-1'
  const available = data?.assignments.filter((a) => a.status === 'Available') || []
  const assigned = data?.assignments.filter((a) => a.volunteerId === volunteerId) || []
  const metrics = getVolunteerMetrics(data?.assignments || [], volunteerId)
  const nextStatus = { Claimed: 'Picked Up', 'Picked Up': 'In Transit', 'In Transit': 'Delivered' }

  return (
    <main className="dashboard-main">
      <div className="welcome-row"><div><span>Volunteer · {activePageLabel(page)}</span><h1>Ready to deliver, {user.name.split(' ')[0]}?</h1></div></div>
      {page === 'overview' && <>
        <StatCards items={[
          ['Available tasks', available.length, Truck, 'orange'], ['My assignments', metrics.myAssignments, ClipboardList, 'blue'],
          ['Completed', metrics.completed, CheckCircle2, 'green'],
          ['Items in transit', metrics.itemsInTransit, Package, 'teal'],
        ]} />
        <InventorySummary
          summary={{ ...dashboard?.inventoryTotals, byCategory: dashboard?.inventoryByCategory }}
          title="Network inventory"
          scope="All collection centres"
        />
      </>}
      {page === 'available-tasks' && <section className="panel table-panel">
        <div className="panel-title"><div><span>Nearby</span><h2>Available pickup tasks</h2></div></div>
        {available.length === 0 ? <EmptyState text="No available pickups right now." /> :
          <Table headers={['Task', 'From', 'To', 'Item', 'Quantity', 'Urgency', 'Action']}>
            {available.map((a) => <tr key={a.id}><td><b>{a.id}</b></td><td>{a.centreName}</td><td>{a.shelterName}</td><td>{a.category}</td><td>{a.quantity}</td><td><Urgency value={getAssignmentUrgency(a)} /></td><td><button className="small-btn primary" onClick={() => run(api(`/assignments/${a.id}/claim`, { method: 'POST', body: JSON.stringify({ volunteerId }) }), 'Pickup claimed successfully')}>Claim task</button></td></tr>)}
          </Table>}
      </section>}
      {page === 'my-assignments' && <section className="panel table-panel">
        <div className="panel-title"><div><span>My route</span><h2>Assigned deliveries</h2></div></div>
        {assigned.length === 0 ? <EmptyState text="Claim a task to start a delivery." /> :
          <Table headers={['Task', 'Collection', 'Shelter', 'Quantity', 'Urgency', 'Status', 'Update']}>
            {assigned.map((a) => <tr key={a.id}><td><b>{a.id}</b></td><td>{a.centreName}</td><td>{a.shelterName}</td><td>{a.quantity}</td><td><Urgency value={getAssignmentUrgency(a)} /></td><td><Status value={a.status} /></td><td>{nextStatus[a.status] ? <button className="small-btn" onClick={() => run(api(`/assignments/${a.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus[a.status] }) }), `Status updated to ${nextStatus[a.status]}`)}>{nextStatus[a.status]}</button> : <span className="confirmed">Delivered</span>}</td></tr>)}
          </Table>}
      </section>}
    </main>
  )
}

function AdminDashboard({ data, dashboard, page }) {
  const category = dashboard?.inventoryByCategory || []
  const urgent = data?.requests.filter((r) => r.urgency === 'Critical' && r.status !== 'Delivered') || []
  const recent = data?.transactions.slice(0, 8) || []

  return (
    <main className="dashboard-main">
      <div className="welcome-row"><div><span>Platform operations · {activePageLabel(page)}</span><h1>Winter relief overview</h1></div></div>
      {page === 'overview' && <StatCards items={[
        ['Total donations', dashboard?.totalDonations || 0, Package, 'teal'], ['Shelters', dashboard?.totalShelters || 0, Home, 'blue'],
        ['Volunteers', dashboard?.totalVolunteers || 0, Users, 'orange'], ['Active requests', dashboard?.activeRequests || 0, ClipboardList, 'green'],
        ['Pending deliveries', dashboard?.pendingDeliveries || 0, Truck, 'orange'], ['Completed', dashboard?.completedDeliveries || 0, CheckCircle2, 'green'],
      ]} />}
      {page === 'inventory' && <InventorySummary
        summary={{ ...dashboard?.inventoryTotals, byCategory: dashboard?.inventoryByCategory }}
        title="Network inventory"
        scope="All collection centres"
      />}
      {(page === 'overview' || page === 'inventory' || page === 'operations') && <div className="dashboard-grid two">
        {(page === 'overview' || page === 'inventory') && <section className="panel">
          <div className="panel-title"><div><span>All collection centres</span><h2>Inventory distribution</h2></div></div>
          <div className="chart">
            {category.map((item) => (
              <div className="chart-row" key={item.category}>
                <b>{item.category}</b>
                <div className="chart-bars">
                  <div><span style={{ height: `${Math.min(100, item.available)}px` }} className="available" /><small>{item.available}</small></div>
                  <div><span style={{ height: `${Math.min(100, item.reserved)}px` }} className="reserved" /><small>{item.reserved}</small></div>
                  <div><span style={{ height: `${Math.min(100, item.claimed)}px` }} className="claimed" /><small>{item.claimed}</small></div>
                  <div><span style={{ height: `${Math.min(100, item.delivered)}px` }} className="delivered" /><small>{item.delivered}</small></div>
                </div>
              </div>
            ))}
          </div>
          <div className="chart-legend"><span><i className="available" /> Available</span><span><i className="reserved" /> Reserved</span><span><i className="claimed" /> Claimed</span><span><i className="delivered" /> Delivered</span></div>
        </section>}
        {(page === 'overview' || page === 'operations') && <section className="panel">
          <div className="panel-title"><div><span>Priority</span><h2>Critical requirements</h2></div></div>
          {urgent.length === 0 ? <EmptyState text="No critical requirements." /> :
            <div className="requirement-list">{urgent.map((r) => <div key={r.id}><div className="req-icon"><AlertCircle size={18} /></div><div><strong>{r.shelterName}</strong><small>{r.quantity} {r.category} · {r.location}</small></div><Urgency value={r.urgency} /></div>)}</div>}
        </section>}
      </div>}
      {page === 'operations' && <section className="panel table-panel">
        <div className="panel-title"><div><span>Audit</span><h2>Recent activity</h2></div></div>
        {recent.length === 0 ? <EmptyState text="No activity recorded." /> :
          <Table headers={['Time', 'Donation', 'Movement', 'Quantity', 'Assignment']}>
            {recent.map((t) => <tr key={t.id}><td>{new Date(t.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</td><td><b>{t.donationId}</b></td><td>{t.type}</td><td>{t.quantity}</td><td>{t.assignmentId || '—'}</td></tr>)}
          </Table>}
      </section>}
    </main>
  )
}

function Table({ headers, children }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}

function InventorySummary({ summary, title, scope }) {
  const categories = summary?.byCategory || []
  const totals = summary || {}
  return (
    <section className="panel table-panel inventory-summary">
      <div className="panel-title"><div><span>{scope}</span><h2>{title}</h2></div></div>
      <Table headers={['Category', 'Donated', 'Available', 'Reserved', 'Claimed', 'Delivered']}>
        {categories.map((item) => (
          <tr key={item.category}>
            <td><b>{item.category}</b></td><td>{item.total}</td><td>{item.available}</td>
            <td>{item.reserved}</td><td>{item.claimed}</td><td>{item.delivered}</td>
          </tr>
        ))}
        <tr className="inventory-total-row">
          <td><b>Total</b></td><td>{totals.total || 0}</td><td>{totals.available || 0}</td>
          <td>{totals.reserved || 0}</td><td>{totals.claimed || 0}</td><td>{totals.delivered || 0}</td>
        </tr>
      </Table>
    </section>
  )
}

function Status({ value }) {
  return <span className={`status ${value.toLowerCase().replaceAll(' ', '-')}`}>{value}</span>
}

function Urgency({ value }) {
  return <span className={`urgency ${value.toLowerCase()}`}><i />{value}</span>
}

function EmptyState({ text }) {
  return <div className="empty-state"><Package size={22} /><span>{text}</span></div>
}

export default App
