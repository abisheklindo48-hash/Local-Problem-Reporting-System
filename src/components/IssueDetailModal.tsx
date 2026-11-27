import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  X,
  MapPin,
  ThumbsUp,
  Send,
  Building2,
  User,
  ImageOff,
} from 'lucide-react';
import type { AuthUser, PublicIssue } from '../types';
import { PriorityText, StatusLabel } from './StatusLabel';
import { addIssueComment, formatDateTime, formatRelativeTime } from '../utils/api';

interface IssueDetailModalProps {
  issue: PublicIssue;
  currentUser: AuthUser | null;
  onClose: () => void;
  onToggleUpvote: (issueId: string) => void;
  onIssueUpdated: (updated: PublicIssue) => void;
  onRequestAuth: (notice: string) => void;
}

export function IssueDetailModal({
  issue,
  currentUser,
  onClose,
  onToggleUpvote,
  onIssueUpdated,
  onRequestAuth,
}: IssueDetailModalProps) {
  const [imgError, setImgError] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequestAuth('Sign in as a Citizen or Municipal Employee to post a field note.');
      return;
    }
    if (commentBody.trim().length < 3) {
      setError('Please enter a note of at least 3 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const updated = await addIssueComment(issue.id, {
        body: commentBody.trim(),
      });
      onIssueUpdated(updated);
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Sticky modal header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-slate-500 min-w-0">
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {issue.trackingId}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{issue.category}</span>
            <span aria-hidden="true">·</span>
            <StatusLabel status={issue.status} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Close issue details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Primary Heading */}
          <div>
            <h2
              id="issue-detail-title"
              className="font-display text-2xl font-bold text-slate-900 leading-tight text-balance"
            >
              {issue.title}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                {issue.address} ({issue.subDistrict ? `${issue.subDistrict}, ` : ''}
                {issue.ward})
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                {issue.assignedDepartment}
              </span>
              <span aria-hidden="true">·</span>
              <PriorityText priority={issue.priority} />
            </div>
          </div>

          {issue.photoUrl && (
            <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
              {!imgError ? (
                <img
                  src={issue.photoUrl}
                  alt={issue.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                  <ImageOff className="w-6 h-6 mb-2" aria-hidden="true" />
                  <span className="text-sm text-slate-500">Inspection photo unavailable</span>
                </div>
              )}
            </div>
          )}

          {/* Description & Endorsement */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 pb-6 border-b border-slate-200">
            <div className="space-y-2 flex-1">
              <h3 className="text-xs font-semibold text-slate-500">Reported Description</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {issue.description}
              </p>
              <p className="text-xs text-slate-500 pt-1">
                Submitted by <span className="text-slate-700 font-medium">{issue.reporterName}</span>{' '}
                on {formatDateTime(issue.createdAt)} · Grid ({issue.coordinates.x}, {issue.coordinates.y})
              </p>
            </div>

            <button
              type="button"
              onClick={() => onToggleUpvote(issue.id)}
              aria-pressed={Boolean(issue.hasUpvoted)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                issue.hasUpvoted
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <ThumbsUp className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">{issue.upvotes}</span>
              <span>{issue.hasUpvoted ? 'Verified by You' : 'Verify Issue'}</span>
            </button>
          </div>

          {/* Official Resolution Timeline */}
          <div className="pb-6 border-b border-slate-200">
            <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
              Dispatch &amp; Resolution Log
            </h3>
            <ol className="space-y-4">
              {issue.timeline.map((step) => (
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
                    <p className="text-xs text-slate-500 mt-0.5">{step.actor}</p>
                    {step.note && (
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{step.note}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Community & Crew Notes */}
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
              Field Notes ({issue.comments.length})
            </h3>

            {issue.comments.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">
                No field notes yet. Add helpful context such as obstructions, landmark details, or current conditions.
              </p>
            ) : (
              <ul className="space-y-3 mb-5">
                {issue.comments.map((comment) => (
                  <li
                    key={comment.id}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {comment.authorName}
                        <span className="font-normal text-slate-500">
                          · {comment.authorRole}
                        </span>
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{comment.body}</p>
                  </li>
                ))}
              </ul>
            )}

            {currentUser ? (
              <form onSubmit={handleSubmitComment} className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Posting as <strong className="text-slate-800">{currentUser.name}</strong> ·{' '}
                    {currentUser.role === 'employee' ? 'Municipal Crew' : 'Resident'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Add a field update or landmark note..."
                    maxLength={800}
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{submitting ? 'Posting...' : 'Post Field Note'}</span>
                  </button>
                </div>
                {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
              </form>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  Sign in as a Citizen or Municipal Employee to post a field note.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onRequestAuth('Sign in or sign up to post field notes on local reports.')
                  }
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In / Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
