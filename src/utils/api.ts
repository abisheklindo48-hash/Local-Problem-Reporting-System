import type {
  AuthConfigStatus,
  AuthUser,
  CityWard,
  CreateIssuePayload,
  IssuePriority,
  IssueStatus,
  MunicipalDepartment,
  PublicIssue,
  UserRole,
} from '../types';

const MY_REPORTS_KEY = 'civicledger_my_reports';

// Held strictly in JS memory (never written to localStorage/sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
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

function buildHeaders(includeJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryAuthToken) {
    headers['Authorization'] = `Bearer ${memoryAuthToken}`;
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new Error(`${fallbackError} (HTTP ${res.status})`);
      }
      throw new Error('Server returned an unexpected non-JSON response.');
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: string } | null;
    throw new Error(errObj?.error || `${fallbackError} (HTTP ${res.status})`);
  }

  return data as T;
}

export async function fetchAuthConfig(): Promise<AuthConfigStatus> {
  const res = await fetch('/api/auth/config');
  return parseJsonResponse<AuthConfigStatus>(res, 'Unable to load sign-in options.');
}

export async function signupAccount(payload: {
  role: UserRole;
  name: string;
  email: string;
  password: string;
  ward?: CityWard;
  department?: MunicipalDepartment;
  accessCode?: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(
    res,
    'Unable to create account.'
  );
  setAuthToken(data.token);
  return data;
}

export async function loginAccount(payload: {
  role: UserRole;
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(
    res,
    'Unable to sign in.'
  );
  setAuthToken(data.token);
  return data;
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
    headers: buildHeaders(false),
  });
  const data = await parseJsonResponse<{ issues: PublicIssue[] }>(
    res,
    'Failed to load issues.'
  );
  return data.issues;
}

export async function lookupIssueByTracking(trackingOrId: string): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(trackingOrId.trim())}`, {
    headers: buildHeaders(false),
  });
  const data = await parseJsonResponse<{ issue: PublicIssue }>(res, 'Report not found.');
  return data.issue;
}

export async function createIssue(payload: CreateIssuePayload): Promise<PublicIssue> {
  const res = await fetch('/api/issues', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ issue: PublicIssue }>(res, 'Unable to submit report.');
  saveTrackingId(data.issue.trackingId);
  return data.issue;
}

export async function toggleUpvote(issueId: string): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/upvote`, {
    method: 'POST',
    headers: buildHeaders(true),
  });
  const data = await parseJsonResponse<{ issue: PublicIssue }>(
    res,
    'Unable to update endorsement.'
  );
  return data.issue;
}

export async function addIssueComment(
  issueId: string,
  payload: { body: string }
): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/comments`, {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ issue: PublicIssue }>(res, 'Unable to post note.');
  return data.issue;
}

export async function updateIssueTriage(
  issueId: string,
  payload: {
    status: IssueStatus;
    priority: IssuePriority;
    assignedDepartment: MunicipalDepartment;
    officialNote?: string;
  }
): Promise<PublicIssue> {
  const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/triage`, {
    method: 'PATCH',
    headers: buildHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ issue: PublicIssue }>(
    res,
    'Unable to update triage record.'
  );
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
