import { useState } from 'react';
import { MapPin, MessageSquare, ThumbsUp, ArrowUpRight, ImageOff } from 'lucide-react';
import type { PublicIssue } from '../types';
import { PriorityText, StatusLabel } from './StatusLabel';
import { formatRelativeTime } from '../utils/api';

interface IssueCardProps {
  issue: PublicIssue;
  onSelect: (issue: PublicIssue) => void;
  onToggleUpvote: (issueId: string) => void;
}

export function IssueCard({ issue, onSelect, onToggleUpvote }: IssueCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between transition-colors duration-150 hover:border-slate-300">
      <div>
        {/* Top unboxed metadata line */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 min-w-0">
            <span className="font-mono font-medium text-slate-700 tabular-nums">
              {issue.trackingId}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{issue.category}</span>
            <span aria-hidden="true">·</span>
            <span>
              {issue.ward}
              {issue.subDistrict ? ` · ${issue.subDistrict}` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeTime(issue.createdAt)}</span>
          </div>
          <StatusLabel status={issue.status} />
        </div>

        {/* Title, description & optional photo */}
        <div className="mt-4 flex flex-col sm:flex-row gap-4">
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug">
              <button
                type="button"
                onClick={() => onSelect(issue)}
                className="text-left hover:text-blue-700 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {issue.title}
              </button>
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2">
              {issue.description}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[260px]">{issue.address}</span>
              </span>
              <PriorityText priority={issue.priority} />
            </div>
          </div>

          {issue.photoUrl && (
            <button
              type="button"
              onClick={() => onSelect(issue)}
              className="sm:w-36 sm:h-28 w-full aspect-[4/3] sm:aspect-auto rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              aria-label={`View inspection photo for ${issue.title}`}
            >
              {!imgError ? (
                <img
                  src={issue.photoUrl}
                  alt={`Field photo for ${issue.title}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-2 text-center">
                  <ImageOff className="w-4 h-4 mb-1" aria-hidden="true" />
                  <span className="text-[11px] text-slate-500 leading-tight">{issue.category}</span>
                </div>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Bottom action row */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onToggleUpvote(issue.id)}
            aria-pressed={Boolean(issue.hasUpvoted)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
              issue.hasUpvoted
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">{issue.upvotes}</span>
            <span>{issue.hasUpvoted ? 'Verified' : 'Verify'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelect(issue)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {issue.comments.length} {issue.comments.length === 1 ? 'note' : 'notes'}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelect(issue)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <span>Inspect Details</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
