import { AlertCircle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { IssuePriority, IssueStatus } from '../types';

export function StatusLabel({ status }: { status: IssueStatus }) {
  if (status === 'Open') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Open</span>
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>In Progress</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Resolved</span>
    </span>
  );
}

export function PriorityText({ priority }: { priority: IssuePriority }) {
  if (priority === 'Safety Hazard') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Safety Hazard</span>
      </span>
    );
  }
  if (priority === 'Elevated') {
    return (
      <span className="text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        Elevated Priority
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
      Routine
    </span>
  );
}
