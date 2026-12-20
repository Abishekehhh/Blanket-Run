export function getPendingPickups(assignments, centreId) {
  return assignments.filter((assignment) => assignment.centreId === centreId && assignment.status !== 'Delivered')
}

export function getAssignmentUrgency(assignment) {
  return assignment.urgency || 'Not recorded'
}

export function getActivityDescription(transaction, data) {
  const donation = data?.donations?.find((item) => item.id === transaction.donationId)
  const volunteer = data?.volunteers?.find((item) => item.id === transaction.volunteerId)
  const category = donation?.category?.toLowerCase()
  const itemName = category
    ? `${transaction.quantity} ${category}${transaction.quantity === 1 ? '' : 's'}`
    : `${transaction.quantity} items`
  const labels = {
    DONATED: `Donation recorded: ${itemName}`,
    RESERVED: `Reserved for a shelter request: ${itemName}`,
    CLAIMED: `Pickup claimed by ${volunteer?.name || 'a volunteer'}: ${itemName}`,
    DELIVERED: `Delivery marked complete: ${itemName}`,
    CONFIRMED: `Shelter receipt confirmed: ${itemName}`,
  }
  if (transaction.type === 'STATUS_UPDATE') return `Delivery status changed to ${transaction.status}`
  return labels[transaction.type] || `Inventory activity: ${itemName}`
}
