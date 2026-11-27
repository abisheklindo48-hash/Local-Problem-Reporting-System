import { useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { MapPin, ThumbsUp, ArrowUpRight } from 'lucide-react';
import {
  DISTRICT_GEO_POINTS,
  TAMIL_NADU_DISTRICTS,
  findNearestDistrict,
  projectTnCoords,
} from '../types';
import type { CityWard, IssueStatus, PublicIssue, TamilNaduDistrict } from '../types';
import { StatusLabel } from './StatusLabel';
import { formatRelativeTime } from '../utils/api';

interface DistrictMapProps {
  issues: PublicIssue[];
  mode?: 'explore' | 'pick';
  pickedCoords?: { x: number; y: number };
  selectedDistrict?: TamilNaduDistrict;
  onPickCoords?: (coords: { x: number; y: number }, inferredDistrict: CityWard) => void;
  onSelectIssue?: (issue: PublicIssue) => void;
  onToggleUpvote?: (issueId: string) => void;
  onRequestReport?: () => void;
}

// Accurate Tamil Nadu state boundary polygon in [lat, lon]
const TN_BOUNDARY_LATLON: [number, number][] = [
  [13.56, 80.32], // Pulicat Lake
  [13.25, 80.34], // Ennore
  [13.06, 80.28], // Chennai coast
  [12.62, 80.2], // Mahabalipuram
  [12.18, 79.94], // Kalpakkam / Marakkanam
  [11.93, 79.83], // Puducherry coast
  [11.75, 79.78], // Cuddalore
  [11.43, 79.79], // Pichavaram
  [11.1, 79.85], // Tranquebar
  [10.76, 79.85], // Nagapattinam
  [10.28, 79.86], // Point Calimere
  [10.33, 79.38], // Adirampattinam
  [9.88, 79.12], // Mimisal
  [9.52, 78.92], // Devipattinam
  [9.28, 79.31], // Rameswaram Island tip
  [9.25, 79.05], // Mandapam
  [9.12, 78.48], // Sayalkudi
  [8.76, 78.16], // Thoothukudi
  [8.49, 78.13], // Tiruchendur
  [8.17, 77.71], // Kudankulam
  [8.08, 77.55], // Kanyakumari tip
  [8.18, 77.22], // Colachel
  [8.34, 77.15], // Kaliyakkavilai
  [8.68, 77.25], // Papanasam Ghats
  [8.97, 77.2], // Shencottai
  [9.45, 77.45], // Rajapalayam Ghats
  [9.72, 77.26], // Meghamalai
  [10.01, 77.22], // Bodinayakanur
  [10.25, 77.38], // Kodaikanal Hills
  [10.45, 76.88], // Valparai / Anamalai
  [10.85, 76.84], // Walayar Pass
  [11.15, 76.68], // Silent Valley border
  [11.48, 76.32], // Gudalur / Nilgiris west
  [11.68, 76.55], // Mudumalai
  [11.72, 77.08], // Sathyamangalam
  [11.98, 77.72], // Mettur / Kollegal border
  [12.15, 77.78], // Hogenakkal
  [12.52, 77.75], // Anchetty
  [12.76, 77.82], // Hosur north-west
  [12.68, 78.6], // Vaniyambadi
  [12.97, 78.87], // Gudiyatham
  [13.08, 79.3], // Ranipet north
  [13.18, 79.58], // Tiruttani
  [13.45, 80.05], // Gummidipoondi
];

const TN_POLYGON_POINTS = TN_BOUNDARY_LATLON.map(([lat, lon]) => {
  const { x, y } = projectTnCoords(lat, lon);
  return `${x},${y}`;
}).join(' ');

// Major river paths (Cauvery & Vaigai) for geographic orientation
const CAUVERY_PATH = [
  [12.12, 77.77],
  [11.78, 77.79],
  [11.34, 77.73],
  [10.96, 78.08],
  [10.82, 78.69],
  [10.85, 79.15],
  [11.12, 79.68],
  [11.14, 79.85],
]
  .map(([lat, lon], idx) => {
    const { x, y } = projectTnCoords(lat, lon);
    return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
  })
  .join(' ');

const VAIGAI_PATH = [
  [10.01, 77.45],
  [9.93, 78.12],
  [9.72, 78.52],
  [9.38, 78.85],
]
  .map(([lat, lon], idx) => {
    const { x, y } = projectTnCoords(lat, lon);
    return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
  })
  .join(' ');

export function DistrictMap({
  issues,
  mode = 'explore',
  pickedCoords,
  selectedDistrict,
  onPickCoords,
  onSelectIssue,
  onToggleUpvote,
  onRequestReport,
}: DistrictMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(issues[0]?.id ?? null);
  const [statusFilter, setStatusFilter] = useState<'All' | IssueStatus>('All');
  const [districtFilter, setDistrictFilter] = useState<'All' | TamilNaduDistrict>('All');
  const [hoveredDistrict, setHoveredDistrict] = useState<TamilNaduDistrict | null>(null);

  const issueCountByDistrict = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of issues) {
      map.set(item.ward, (map.get(item.ward) ?? 0) + 1);
    }
    return map;
  }, [issues]);

  const visibleIssues = useMemo(() => {
    return issues.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (districtFilter !== 'All' && item.ward !== districtFilter) return false;
      return true;
    });
  }, [issues, statusFilter, districtFilter]);

  const selectedIssue =
    visibleIssues.find((item) => item.id === selectedId) ?? visibleIssues[0] ?? null;

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (mode !== 'pick' || !svgRef.current || !onPickCoords) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = Math.max(4, Math.min(96, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const relY = Math.max(
      4,
      Math.min(121, Math.round(((e.clientY - rect.top) / rect.height) * 125))
    );
    const nearest = findNearestDistrict(relX, relY);
    onPickCoords({ x: relX, y: relY }, nearest);
  };

  if (mode === 'pick') {
    return (
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Click anywhere on Tamil Nadu to drop your location pin
            {hoveredDistrict ? ` · ${hoveredDistrict}` : ''}
          </span>
          <span className="font-mono tabular-nums text-slate-800 font-medium">
            {selectedDistrict || (pickedCoords ? findNearestDistrict(pickedCoords.x, pickedCoords.y) : 'Chennai')}
          </span>
        </div>
        <div className="relative w-full max-w-[380px] mx-auto aspect-[4/5] bg-sky-50/40">
          <svg
            ref={svgRef}
            viewBox="0 0 100 125"
            onClick={handleSvgClick}
            className="w-full h-full cursor-crosshair select-none"
            role="img"
            aria-label="Interactive Tamil Nadu 38-district coordinate selector"
          >
            <TamilNaduGeography
              activeDistrict={selectedDistrict}
              hoveredDistrict={hoveredDistrict}
              onHoverDistrict={setHoveredDistrict}
              onClickDistrict={(d) => {
                if (onPickCoords) {
                  onPickCoords({ x: Math.round(d.x), y: Math.round(d.y) }, d.name);
                }
              }}
            />
            {pickedCoords && (
              <g transform={`translate(${pickedCoords.x}, ${pickedCoords.y})`}>
                <circle r="4.8" fill="#1D4ED8" fillOpacity="0.2" />
                <circle r="2.1" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="0.7" />
              </g>
            )}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Tamil Nadu — All 38 Districts
            </h2>
            <p className="text-xs text-slate-500">
              {hoveredDistrict
                ? `${hoveredDistrict} District · ${issueCountByDistrict.get(hoveredDistrict) ?? 0} reports`
                : 'Click any district node to filter or select a plotted marker'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={districtFilter}
              onChange={(e) =>
                setDistrictFilter(e.target.value as 'All' | TamilNaduDistrict)
              }
              aria-label="Filter map by Tamil Nadu district"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
            >
              <option value="All">All 38 Districts</option>
              {TAMIL_NADU_DISTRICTS.map((dist) => {
                const count = issueCountByDistrict.get(dist) ?? 0;
                return (
                  <option key={dist} value={dist}>
                    {dist} {count > 0 ? `(${count})` : ''}
                  </option>
                );
              })}
            </select>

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
        </div>

        <div className="relative flex-1 min-h-[480px] bg-sky-50/50 flex items-center justify-center p-2">
          <svg
            viewBox="0 0 100 125"
            className="w-full max-w-[460px] h-auto max-h-[560px] select-none"
            role="img"
            aria-label="Interactive Tamil Nadu state map showing all 38 districts and reported problems"
          >
            <TamilNaduGeography
              activeDistrict={districtFilter === 'All' ? undefined : districtFilter}
              hoveredDistrict={hoveredDistrict}
              issueCountByDistrict={issueCountByDistrict}
              onHoverDistrict={setHoveredDistrict}
              onClickDistrict={(d) =>
                setDistrictFilter((prev) => (prev === d.name ? 'All' : d.name))
              }
            />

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
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(issue.id);
                  }}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${issue.trackingId}: ${issue.title} (${issue.ward}, ${issue.status})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(issue.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle r="4.6" fill={fill} fillOpacity="0.18" stroke={fill} strokeWidth="0.4" />
                  )}
                  {issue.status === 'Open' && (
                    <circle r={isSelected ? '2.4' : '1.9'} fill={fill} stroke="#FFFFFF" strokeWidth="0.55" />
                  )}
                  {issue.status === 'In Progress' && (
                    <rect
                      x={isSelected ? -2.1 : -1.6}
                      y={isSelected ? -2.1 : -1.6}
                      width={isSelected ? 4.2 : 3.2}
                      height={isSelected ? 4.2 : 3.2}
                      transform="rotate(45)"
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="0.55"
                    />
                  )}
                  {issue.status === 'Resolved' && (
                    <rect
                      x={isSelected ? -2.0 : -1.5}
                      y={isSelected ? -2.0 : -1.5}
                      width={isSelected ? 4.0 : 3.0}
                      height={isSelected ? 4.0 : 3.0}
                      rx="0.5"
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth="0.55"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-700 inline-block" aria-hidden="true" />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-amber-700 rotate-45 inline-block" aria-hidden="true" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" aria-hidden="true" />
              Resolved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" aria-hidden="true" />
              District HQ (38)
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-500">
            {visibleIssues.length} plotted {visibleIssues.length === 1 ? 'report' : 'reports'}
          </span>
        </div>
      </div>

      {/* Selected pin dossier / district panel */}
      <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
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
                <span>
                  {selectedIssue.subDistrict ? `${selectedIssue.subDistrict}, ` : ''}
                  {selectedIssue.ward} District
                </span>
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
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {districtFilter === 'All'
                  ? 'Tamil Nadu State Overview'
                  : `${districtFilter} District`}
              </h3>
              {districtFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setDistrictFilter('All')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Show All 38
                </button>
              )}
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {districtFilter === 'All'
                ? 'No problem reports have been plotted on the Tamil Nadu map yet. Select any of the 38 districts or submit a new report to pin an issue.'
                : `No ${statusFilter === 'All' ? '' : `${statusFilter.toLowerCase()} `}reports found in ${districtFilter} District.`}
            </p>
            <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pt-1 pr-1">
              {TAMIL_NADU_DISTRICTS.map((dist) => {
                const count = issueCountByDistrict.get(dist) ?? 0;
                const active = districtFilter === dist;
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setDistrictFilter(active ? 'All' : dist)}
                    className={`px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 border-blue-700 text-blue-800 font-semibold'
                        : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">{dist}</span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums ml-1.5">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            {onRequestReport && (
              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onRequestReport}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  Report a Problem in Tamil Nadu
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

interface TamilNaduGeographyProps {
  activeDistrict?: TamilNaduDistrict;
  hoveredDistrict?: TamilNaduDistrict | null;
  issueCountByDistrict?: Map<string, number>;
  onHoverDistrict?: (district: TamilNaduDistrict | null) => void;
  onClickDistrict?: (district: (typeof DISTRICT_GEO_POINTS)[number]) => void;
}

function TamilNaduGeography({
  activeDistrict,
  hoveredDistrict,
  issueCountByDistrict,
  onHoverDistrict,
  onClickDistrict,
}: TamilNaduGeographyProps) {
  return (
    <g>
      {/* Bay of Bengal & Indian Ocean water canvas */}
      <rect x="0" y="0" width="100" height="125" fill="#EFF6FF" />

      {/* Neighboring States Context Labels (Karnataka, Andhra Pradesh, Kerala, Bay of Bengal) */}
      <text x="20" y="14" fontSize="2.3" fill="#94A3B8" fontWeight="500">
        Karnataka
      </text>
      <text x="64" y="6" fontSize="2.3" fill="#94A3B8" fontWeight="500">
        Andhra Pradesh
      </text>
      <text x="9" y="70" fontSize="2.3" fill="#94A3B8" fontWeight="500" transform="rotate(-70 9 70)">
        Kerala
      </text>
      <text x="74" y="75" fontSize="2.5" fill="#60A5FA" fontWeight="600">
        Bay of Bengal
      </text>
      <text x="62" y="109" fontSize="2.1" fill="#60A5FA">
        Gulf of Mannar
      </text>

      {/* Tamil Nadu State Polygon */}
      <polygon
        points={TN_POLYGON_POINTS}
        fill="#FFFFFF"
        stroke="#64748B"
        strokeWidth="0.65"
        strokeLinejoin="round"
      />

      {/* Major Rivers (Cauvery & Vaigai) */}
      <path d={CAUVERY_PATH} fill="none" stroke="#BAE6FD" strokeWidth="0.6" strokeLinecap="round" />
      <path d={VAIGAI_PATH} fill="none" stroke="#BAE6FD" strokeWidth="0.5" strokeLinecap="round" />

      {/* All 38 Tamil Nadu District Nodes */}
      {DISTRICT_GEO_POINTS.map((d) => {
        const isActive = activeDistrict === d.name;
        const isHovered = hoveredDistrict === d.name;
        const hasIssues = (issueCountByDistrict?.get(d.name) ?? 0) > 0;
        const showLabel = d.majorHub || isActive || isHovered;

        return (
          <g
            key={d.name}
            transform={`translate(${d.x}, ${d.y})`}
            onMouseEnter={() => onHoverDistrict?.(d.name)}
            onMouseLeave={() => onHoverDistrict?.(null)}
            onClick={(e) => {
              if (onClickDistrict) {
                e.stopPropagation();
                onClickDistrict(d);
              }
            }}
            className="cursor-pointer"
          >
            {(isActive || isHovered) && (
              <circle r="2.8" fill="#1D4ED8" fillOpacity="0.16" />
            )}
            <circle
              r={isActive || isHovered ? '1.35' : hasIssues ? '1.05' : '0.8'}
              fill={isActive || isHovered ? '#1D4ED8' : hasIssues ? '#0F172A' : '#94A3B8'}
              stroke="#FFFFFF"
              strokeWidth="0.3"
            />
            {showLabel && (
              <text
                x={d.lon > 79.4 ? -1.8 : 1.8}
                y="0.8"
                textAnchor={d.lon > 79.4 ? 'end' : 'start'}
                fontSize={isActive || isHovered ? '2.5' : '2.05'}
                fontWeight={isActive || isHovered ? '700' : '600'}
                fill={isActive || isHovered ? '#1E3A8A' : '#475569'}
                style={{ pointerEvents: 'none', fontFamily: 'Public Sans, sans-serif' }}
              >
                {d.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
