import type {
  CreateIssuePayload,
  IssuePriority,
  IssueStatus,
  MunicipalDepartment,
  PublicIssue,
} from '../types';

const VOTER_KEY = 'civicledger_voter_id';
const MY_REPORTS_KEY = 'civicledger_my_reports';

export function getVoterId(): string {
  try {
    let id = localStorage.getItem(VOTER_KEY);
    if (!id) {
      id = `v-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      localStorage.setItem(VOTER_KEY, id);
    }
    return id;
  } catch {
    return 'guest-voter';
  }
}

export function getSavedTrackingIds(): string[] {
  try {
    const raw = localStorage.getItem(MY_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTrackingId(trackingId: string): void {
  try {
    const current = getSavedTrackingIds();
    if (!current.includes(trackingId)) {
      localStorage.setItem(MY_REPORTS_KEY, JSON.stringify([trackingId, ...current].slice(0, 20)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function buildHeaders(): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-voter-id': getVoterId(),
  };
}

export async function fetchIssues(filters?: {
  status?: string;
  category?: string;
  ward?: string;
  q?: string;
}): Promise<PublicIssue[]> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters?.category && filters.category !== 'All') params.set('category', filters.category);
  if (filters?.ward && filters.ward !== 'All') params.set('ward', filters.ward);
  if (filters?.q) params.set('q', filters.q);

  const qs = params.toString();
  const res = await fetch(`/api/issues${qs ? `?${qs}` : ''}`, {
    headers: { 'x-voter-id': getVoterId() },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load issues.');
  }
  return data.issues;
}

export async function lookupIssueByTracking(trackingOrId: string): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(trackingOrId.trim())}`, {
    headers: { 'x-voter-id': getVoterId() },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Report not found.');
  }
  return data.issue;
}

export async function createIssue(payload: CreateIssuePayload): Promise<PublicIssue> {
  const res = await fetch('/api/issues', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to submit report.');
  }
  saveTrackingId(data.issue.trackingId);
  return data.issue;
}

export async function toggleUpvote(issueId: string): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/upvote`, {
    method: 'POST',
    headers: buildHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to update endorsement.');
  }
  return data.issue;
}

export async function addIssueComment(
  issueId: string,
  payload: { authorName: string; authorRole: 'Resident' | 'Municipal Crew'; body: string }
): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/comments`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to post note.');
  }
  return data.issue;
}

export async function updateIssueTriage(
  issueId: string,
  payload: {
    status: IssueStatus;
    priority: IssuePriority;
    assignedDepartment: MunicipalDepartment;
    officialNote?: string;
    actorName?: string;
  }
): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/triage`, {
    method: 'PATCH',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Unable to update triage record.');
  }
  return data.issue;
}

export function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
