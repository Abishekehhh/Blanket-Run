export const dashboardNavigation = {
  collection: [
    { label: 'Overview', page: 'overview' },
    { label: 'Donations', page: 'donations' },
    { label: 'Requests', page: 'requests' },
  ],
  shelter: [
    { label: 'Overview', page: 'overview' },
    { label: 'Requests', page: 'requests' },
    { label: 'Deliveries', page: 'deliveries' },
  ],
  volunteer: [
    { label: 'Overview', page: 'overview' },
    { label: 'Available tasks', page: 'available-tasks' },
    { label: 'My assignments', page: 'my-assignments' },
  ],
  admin: [
    { label: 'Overview', page: 'overview' },
    { label: 'Inventory', page: 'inventory' },
    { label: 'Operations', page: 'operations' },
  ],
}

export function getDashboardPage(role, label) {
  return dashboardNavigation[role]?.find((item) => item.label === label)?.page || 'overview'
}
