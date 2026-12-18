export const STATUSES = [
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'ready_for_qa', label: 'Ready for QA' },
  { key: 'testing', label: 'Testing' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

export function canReportIssue(role, archived) {
  return !archived && ['admin', 'developer'].includes(role);
}

// The API checks permissions again before writing.
export function destinations(issue, { role, userId, archived }) {
  if (archived || !userId) return [];
  const admin = role === 'admin';
  const reviewer = admin || role === 'qa_tester';
  const assigned = (issue.assignee?._id || issue.assignee) === userId;
  const canWork = admin || (role === 'developer' && assigned);
  const independent = !assigned && issue.fixedBy !== userId;
  switch (issue.status) {
    case 'open':
      if (admin) return ['in_progress', 'closed'];
      return canWork ? ['in_progress'] : [];
    case 'in_progress':
      return canWork ? ['ready_for_qa'] : [];
    case 'ready_for_qa':
      return reviewer ? ['testing'] : [];
    case 'testing':
    case 'resolved':
      if (!reviewer) return [];
      if (!independent) return ['in_progress'];
      return [issue.status === 'testing' ? 'resolved' : 'closed', 'in_progress'];
    default:
      return [];
  }
}

export function dialogFor(from, to) {
  if (to === 'ready_for_qa') return 'fix';
  if (from === 'open' && to === 'closed') return 'disposition';
  if (['testing', 'resolved'].includes(from) && to === 'in_progress') return 'reject';
  if (to === 'resolved') return 'verify';
  return null;
}
