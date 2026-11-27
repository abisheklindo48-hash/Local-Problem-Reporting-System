import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  MUNICIPAL_DEPARTMENTS,
} from '../types';
import type {
  AuthUser,
  IssuePriority,
  IssueStatus,
  MunicipalDepartment,
  PublicIssue,
} from '../types';
import { PriorityText, StatusLabel } from './StatusLabel';
import { formatRelativeTime, updateIssueTriage } from '../utils/api';
import type { AuthMode } from './AuthModal';

interface TriageDeskProps {
  issues: PublicIssue[];
  currentUser: AuthUser | null;
  onIssueUpdated: (updated: PublicIssue) => void;
  onInspectIssue: (issue: PublicIssue) => void;
  onOpenEmployeeAuth: (mode: AuthMode) => void;
}

export function TriageDesk({
  issues,
  currentUser,
  onIssueUpdated,
  onInspectIssue,
  onOpenEmployeeAuth,
}: TriageDeskProps) {
  const [selectedId, setSelectedId] = useState<string>(issues[0]?.id ?? '');
  const selectedIssue = issues.find((i) => i.id === selectedId) ?? issues[0] ?? null;

  const [status, setStatus] = useState<IssueStatus>(selectedIssue?.status ?? 'Open');
  const [priority, setPriority] = useState<IssuePriority>(selectedIssue?.priority ?? 'Routine');
  const [department, setDepartment] = useState<MunicipalDepartment>(
    selectedIssue?.assignedDepartment ?? 'Unassigned'
  );
  const [officialNote, setOfficialNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedIssue) {
      setStatus(selectedIssue.status);
      setPriority(selectedIssue.priority);
      setDepartment(selectedIssue.assignedDepartment);
      setOfficialNote('');
      setFeedback(null);
      setError(null);
    }
  }, [selectedIssue?.id]);

  if (!currentUser || currentUser.role !== 'employee') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Municipal Employee Sign-In Required
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {currentUser
                ? `You are currently signed in as ${currentUser.name} (Citizen). Dispatching crews, assigning departments, and closing issues require a verified Municipal Employee account.`
                : 'Sign in with a Municipal Employee account or create an Employee account to access the dispatch queue and update report statuses.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenEmployeeAuth('login')}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Employee Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenEmployeeAuth('signup')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                Employee Sign Up
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveTriage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedIssue) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await updateIssueTriage(selectedIssue.id, {
        status,
        priority,
        assignedDepartment: department,
        officialNote: officialNote.trim() || undefined,
      });
      onIssueUpdated(updated);
      setOfficialNote('');
      setFeedback(`Updated ${updated.trackingId} to ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save triage changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Dense Tabular Queue */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Municipal Dispatch Queue
            </h2>
            <p className="text-xs text-slate-500">
              Signed in as {currentUser.name} · {currentUser.department}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {issues.length} total records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">ID</th>
                <th className="py-2.5 px-4">Problem &amp; Location</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Department</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Priority</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {issues.map((issue) => {
                const isSelected = selectedIssue?.id === issue.id;
                return (
                  <tr
                    key={issue.id}
                    onClick={() => setSelectedId(issue.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {issue.trackingId}
                    </td>
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="font-medium text-slate-900 line-clamp-1">{issue.title}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {issue.address} ·{' '}
                        {issue.subDistrict ? `${issue.subDistrict}, ` : ''}
                        {issue.ward} · {formatRelativeTime(issue.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {issue.assignedDepartment}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PriorityText priority={issue.priority} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={issue.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                      {issue.upvotes}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Crew Action Panel */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
        {selectedIssue ? (
          <form onSubmit={handleSaveTriage} className="space-y-4">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {selectedIssue.trackingId}
              </span>
              <button
                type="button"
                onClick={() => onInspectIssue(selectedIssue)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Open Full Dossier
              </button>
            </div>

            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                {selectedIssue.title}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {selectedIssue.address} ·{' '}
                {selectedIssue.subDistrict ? `${selectedIssue.subDistrict}, ` : ''}
                {selectedIssue.ward}
              </p>
            </div>

            <div>
              <label htmlFor="triage-status" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Resolution Status
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Open', 'In Progress', 'Resolved'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      status === s
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="triage-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assigned Municipal Crew
              </label>
              <select
                id="triage-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as MunicipalDepartment)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              >
                {MUNICIPAL_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="triage-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Triage Priority
              </label>
              <select
                id="triage-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              >
                <option value="Routine">Routine</option>
                <option value="Elevated">Elevated</option>
                <option value="Safety Hazard">Safety Hazard</option>
              </select>
            </div>

            <div>
              <label htmlFor="triage-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Official Crew / Resolution Note
              </label>
              <textarea
                id="triage-note"
                rows={3}
                maxLength={600}
                value={officialNote}
                onChange={(e) => setOfficialNote(e.target.value)}
                placeholder="Log crew inspection findings, patch schedule, or completion summary..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {feedback && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {feedback}
              </p>
            )}
            {error && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Updating Dispatch...' : 'Save Triage Update'}
            </button>
          </form>
        ) : (
          <p className="text-sm text-slate-500">No reports available for triage.</p>
        )}
      </aside>
    </div>
  );
}
