import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { MapPin, ThumbsUp, ArrowUpRight } from 'lucide-react';
import type { CityWard, IssueStatus, PublicIssue } from '../types';
import { StatusLabel } from './StatusLabel';
import { formatRelativeTime } from '../utils/api';

interface DistrictMapProps {
  issues: PublicIssue[];
  mode?: 'explore' | 'pick';
  pickedCoords?: { x: number; y: number };
  onPickCoords?: (coords: { x: number; y: number }, inferredWard: CityWard) => void;
  onSelectIssue?: (issue: PublicIssue) => void;
  onToggleUpvote?: (issueId: string) => void;
}

interface WardZone {
  name: CityWard;
  x: number;
  y: number;
  w: number;
  h: number;
  labelX: number;
  labelY: number;
  fill: string;
}

const WARD_ZONES: WardZone[] = [
  { name: 'Maple Ward', x: 4, y: 6, w: 41, h: 43, labelX: 10, labelY: 14, fill: '#F8FAFC' },
  { name: 'Oakridge', x: 52, y: 6, w: 44, h: 38, labelX: 82, labelY: 14, fill: '#F8FAFC' },
  { name: 'Civic Center', x: 35, y: 36, w: 30, h: 27, labelX: 50, labelY: 42, fill: '#EFF6FF' },
  { name: 'Cedar Heights', x: 4, y: 54, w: 46, h: 40, labelX: 12, labelY: 88, fill: '#F0FDF4' },
  { name: 'Harborview', x: 55, y: 54, w: 41, h: 40, labelX: 83, labelY: 88, fill: '#F0F9FF' },
];

export function inferWardFromCoords(x: number, y: number): CityWard {
  if (x >= 35 && x <= 65 && y >= 36 && y <= 63) return 'Civic Center';
  if (x < 50 && y < 52) return 'Maple Ward';
  if (x >= 50 && y < 50) return 'Oakridge';
  if (x < 52 && y >= 52) return 'Cedar Heights';
  return 'Harborview';
}

export function DistrictMap({
  issues,
  mode = 'explore',
  pickedCoords,
  onPickCoords,
  onSelectIssue,
  onToggleUpvote,
}: DistrictMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(issues[0]?.id ?? null);
  const [statusFilter, setStatusFilter] = useState<'All' | IssueStatus>('All');

  const visibleIssues =
    statusFilter === 'All' ? issues : issues.filter((item) => item.status === statusFilter);

  const selectedIssue =
    visibleIssues.find((item) => item.id === selectedId) ?? visibleIssues[0] ?? null;

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (mode !== 'pick' || !svgRef.current || !onPickCoords) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = Math.max(6, Math.min(94, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const relY = Math.max(8, Math.min(92, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    onPickCoords({ x: relX, y: relY }, inferWardFromCoords(relX, relY));
  };

  if (mode === 'pick') {
    return (
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
          <span>Click anywhere on the street grid to drop the problem pin</span>
          <span className="font-mono tabular-nums text-slate-700">
            {pickedCoords ? `Grid ${pickedCoords.x}, ${pickedCoords.y}` : 'Pin unset'}
          </span>
        </div>
        <div className="relative aspect-[16/9] w-full bg-slate-50">
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            onClick={handleSvgClick}
            className="w-full h-full cursor-crosshair select-none"
            role="img"
            aria-label="Interactive neighborhood coordinate selector"
          >
            <MapGeography />
            {pickedCoords && (
              <g transform={`translate(${pickedCoords.x}, ${pickedCoords.y})`}>
                <circle r="4.5" fill="#1D4ED8" fillOpacity="0.18" />
                <circle r="2.2" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="0.7" />
              </g>
            )}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Municipal Ward &amp; Street Grid
            </h2>
            <p className="text-xs text-slate-500">
              Select a marker to inspect report details and crew status
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] bg-slate-50">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full min-h-[380px] select-none"
            role="img"
            aria-label="Interactive city map showing reported neighborhood problems"
          >
            <MapGeography />

            {visibleIssues.map((issue) => {
              const isSelected = selectedIssue?.id === issue.id;
              const fill =
                issue.status === 'Open'
                  ? '#B91C1C'
                  : issue.status === 'In Progress'
                  ? '#B45309'
                  : '#15803D';

              return (
                <g
                  key={issue.id}
                  transform={`translate(${issue.coordinates.x}, ${issue.coordinates.y})`}
                  onClick={() => setSelectedId(issue.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${issue.trackingId}: ${issue.title} (${issue.status})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(issue.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle r="4.8" fill={fill} fillOpacity="0.18" stroke={fill} strokeWidth="0.4" />
                  )}
                  {issue.status === 'Open' && (
                    <circle r={isSelected ? '2.6' : '2.1'} fill={fill} stroke="#FFFFFF" strokeWidth="0.6" />
                  )}
                  {issue.status === 'In Progress' && (
                    <rect
                      x={isSelected ? -2.3 : -1.8}
                      y={isSelected ? -2.3 : -1.8}
                      width={isSelected ? 4.6 : 3.6}
                      height={isSelected ? 4.6 : 3.6}
                      transform="rotate(45)"
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="0.6"
                    />
                  )}
                  {issue.status === 'Resolved' && (
                    <rect
                      x={isSelected ? -2.2 : -1.7}
                      y={isSelected ? -2.2 : -1.7}
                      width={isSelected ? 4.4 : 3.4}
                      height={isSelected ? 4.4 : 3.4}
                      rx="0.6"
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="0.6"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-700 inline-block" aria-hidden="true" />
              Open (Circle)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-amber-700 rotate-45 inline-block" aria-hidden="true" />
              In Progress (Diamond)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" aria-hidden="true" />
              Resolved (Square)
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-500">
            {visibleIssues.length} plotted {visibleIssues.length === 1 ? 'report' : 'reports'}
          </span>
        </div>
      </div>

      {/* Selected pin dossier panel */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        {selectedIssue ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                {selectedIssue.trackingId}
              </span>
              <StatusLabel status={selectedIssue.status} />
            </div>

            {selectedIssue.photoUrl && (
              <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={selectedIssue.photoUrl}
                  alt={selectedIssue.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                <span>{selectedIssue.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedIssue.ward}</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug">
                {selectedIssue.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
                {selectedIssue.description}
              </p>
            </div>

            <div className="pt-2 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{selectedIssue.address}</span>
              </div>
              <div className="text-slate-500">
                Assigned: <span className="text-slate-700 font-medium">{selectedIssue.assignedDepartment}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatRelativeTime(selectedIssue.createdAt)}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              {onToggleUpvote && (
                <button
                  type="button"
                  onClick={() => onToggleUpvote(selectedIssue.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedIssue.hasUpvoted
                      ? 'bg-blue-50 border-blue-200 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{selectedIssue.upvotes}</span>
                  <span>Verify</span>
                </button>
              )}
              {onSelectIssue && (
                <button
                  type="button"
                  onClick={() => onSelectIssue(selectedIssue)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Full Dossier</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-sm text-slate-500">
            No issues match the current map filter.
          </div>
        )}
      </aside>
    </div>
  );
}

function MapGeography() {
  return (
    <g>
      <rect x="0" y="0" width="100" height="100" fill="#F1F5F9" />

      {/* Ward polygons */}
      {WARD_ZONES.map((w) => (
        <g key={w.name}>
          <rect
            x={w.x}
            y={w.y}
            width={w.w}
            height={w.h}
            rx="1.5"
            fill={w.fill}
            stroke="#CBD5E1"
            strokeWidth="0.35"
          />
          <text
            x={w.labelX}
            y={w.labelY}
            textAnchor="middle"
            fontSize="2.8"
            fontWeight="600"
            fill="#64748B"
            style={{ fontFamily: 'Public Sans, sans-serif' }}
          >
            {w.name}
          </text>
        </g>
      ))}

      {/* Cedar Grove Park green belt */}
      <ellipse cx="30" cy="74" rx="14" ry="10" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="0.3" />
      <text x="30" y="75" textAnchor="middle" fontSize="2.2" fill="#166534">
        Cedar Grove Park
      </text>

      {/* Harbor Canal waterway */}
      <path
        d="M 60 95 Q 72 80 98 76 L 98 96 Z"
        fill="#E0F2FE"
        stroke="#7DD3FC"
        strokeWidth="0.3"
      />
      <text x="84" y="93" textAnchor="middle" fontSize="2.1" fill="#0369A1">
        Harbor Canal
      </text>

      {/* Primary Arterial Roads */}
      <line x1="0" y1="33" x2="100" y2="33" stroke="#FFFFFF" strokeWidth="1.6" />
      <line x1="0" y1="33" x2="100" y2="33" stroke="#CBD5E1" strokeWidth="0.25" />

      <line x1="0" y1="50" x2="100" y2="50" stroke="#FFFFFF" strokeWidth="2.1" />
      <line x1="0" y1="50" x2="100" y2="50" stroke="#94A3B8" strokeWidth="0.3" />

      <line x1="0" y1="68" x2="100" y2="68" stroke="#FFFFFF" strokeWidth="1.4" />
      <line x1="0" y1="68" x2="100" y2="68" stroke="#CBD5E1" strokeWidth="0.25" />

      <line x1="25" y1="0" x2="25" y2="100" stroke="#FFFFFF" strokeWidth="1.5" />
      <line x1="25" y1="0" x2="25" y2="100" stroke="#CBD5E1" strokeWidth="0.25" />

      <line x1="50" y1="0" x2="50" y2="100" stroke="#FFFFFF" strokeWidth="2.0" />
      <line x1="50" y1="0" x2="50" y2="100" stroke="#94A3B8" strokeWidth="0.3" />

      <line x1="74" y1="0" x2="74" y2="100" stroke="#FFFFFF" strokeWidth="1.5" />
      <line x1="74" y1="0" x2="74" y2="100" stroke="#CBD5E1" strokeWidth="0.25" />

      {/* Street Labels */}
      <text x="12" y="48.5" fontSize="2.1" fill="#64748B">
        Municipal Way
      </text>
      <text x="12" y="31.5" fontSize="2.0" fill="#64748B">
        W 12th St
      </text>
      <text x="51.5" y="21" fontSize="2.0" fill="#64748B">
        4th Ave
      </text>
    </g>
  );
}
