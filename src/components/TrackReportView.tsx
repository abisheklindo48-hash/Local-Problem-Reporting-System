import { useState } from 'react';
import type { FormEvent } from 'react';
import { Search, ArrowRight } from 'lucide-react';
import type { PublicIssue } from '../types';
import { StatusLabel } from './StatusLabel';
import { formatDateTime, getSavedTrackingIds, lookupIssueByTracking } from '../utils/api';

interface TrackReportViewProps {
  allIssues: PublicIssue[];
  onInspectIssue: (issue: PublicIssue) => void;
}

export function TrackReportView({ allIssues, onInspectIssue }: TrackReportViewProps) {
  const [queryId, setQueryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundIssue, setFoundIssue] = useState<PublicIssue | null>(allIssues[0] ?? null);

  const savedIds = getSavedTrackingIds();
  const myIssues = allIssues.filter((item) => savedIds.includes(item.trackingId));

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = queryId.trim();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const issue = await lookupIssueByTracking(cleaned);
      setFoundIssue(issue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report not found.');
      setFoundIssue(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Look Up Tracking ID
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Enter a CivicLedger reference number (for example,{' '}
            <button
              type="button"
              onClick={() => setQueryId('CL-2041')}
              className="font-mono text-blue-700 hover:underline cursor-pointer"
            >
              CL-2041
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={() => setQueryId('CL-2036')}
              className="font-mono text-blue-700 hover:underline cursor-pointer"
            >
              CL-2036
            </button>
            ) to view crew assignment and timestamped updates.
          </p>

          <form onSubmit={handleLookup} className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
                placeholder="CL-2041"
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Searching...' : 'Look Up'}
            </button>
          </form>

          {error && <p className="mt-3 text-xs font-medium text-red-700">{error}</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Submitted from This Browser
          </h3>
          {myIssues.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              Reports you file from this device will appear here automatically for quick follow-up.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {myIssues.map((item) => (
                <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setFoundIssue(item)}
                    className="text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {item.trackingId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <StatusLabel status={item.status} />
                    </div>
                    <div className="text-sm font-medium text-slate-900 truncate group-hover:text-blue-700 mt-0.5">
                      {item.title}
                    </div>
                  </button>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Lookup Result */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
        {foundIssue ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5 text-xs text-slate-500">
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {foundIssue.trackingId}
                </span>
                <span aria-hidden="true">·</span>
                <span>{foundIssue.category}</span>
                <span aria-hidden="true">·</span>
                <span>{foundIssue.ward}</span>
              </div>
              <StatusLabel status={foundIssue.status} />
            </div>

            <div>
              <h3 className="font-display text-xl font-bold text-slate-900 leading-snug">
                {foundIssue.title}
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                {foundIssue.address} · Assigned to{' '}
                <span className="font-medium text-slate-800">{foundIssue.assignedDepartment}</span>
              </p>
            </div>

            <div className="pt-2">
              <h4 className="text-xs font-semibold text-slate-500 mb-3">Audit Timeline</h4>
              <ol className="space-y-4">
                {foundIssue.timeline.map((step) => (
                  <li key={step.id} className="flex items-start gap-3">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-xs shrink-0 ${
                        step.statusSnapshot === 'Resolved'
                          ? 'bg-emerald-700'
                          : step.statusSnapshot === 'In Progress'
                          ? 'bg-amber-700'
                          : 'bg-red-700'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{step.label}</span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatDateTime(step.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{step.actor}</p>
                      {step.note && (
                        <p className="text-sm text-slate-700 mt-1 leading-relaxed">{step.note}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => onInspectIssue(foundIssue)}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                View Photos &amp; Field Notes
              </button>
            </div>
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-slate-500">
            Enter a tracking ID on the left to inspect its public works timeline.
          </div>
        )}
      </div>
    </div>
  );
}
