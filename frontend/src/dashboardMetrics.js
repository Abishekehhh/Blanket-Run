export function getVolunteerMetrics(assignments, volunteerId) {
  const mine = assignments.filter((assignment) => assignment.volunteerId === volunteerId)
  return {
    myAssignments: mine.length,
    completed: mine.filter((assignment) => assignment.status === 'Delivered').length,
    itemsInTransit: mine
      .filter((assignment) => assignment.status === 'In Transit')
      .reduce((total, assignment) => total + assignment.quantity, 0),
  }
}
