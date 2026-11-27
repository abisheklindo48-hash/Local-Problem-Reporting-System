export type UserRole = 'citizen' | 'employee';

export const TAMIL_NADU_DISTRICTS = [
  'Ariyalur',
  'Chengalpattu',
  'Chennai',
  'Coimbatore',
  'Cuddalore',
  'Dharmapuri',
  'Dindigul',
  'Erode',
  'Kallakurichi',
  'Kanchipuram',
  'Kanyakumari',
  'Karur',
  'Krishnagiri',
  'Madurai',
  'Mayiladuthurai',
  'Nagapattinam',
  'Namakkal',
  'Nilgiris',
  'Perambalur',
  'Pudukkottai',
  'Ramanathapuram',
  'Ranipet',
  'Salem',
  'Sivaganga',
  'Tenkasi',
  'Thanjavur',
  'Theni',
  'Thoothukudi',
  'Tiruchirappalli',
  'Tirunelveli',
  'Tirupattur',
  'Tiruppur',
  'Tiruvallur',
  'Tiruvannamalai',
  'Tiruvarur',
  'Vellore',
  'Villupuram',
  'Virudhunagar',
] as const;

export type TamilNaduDistrict = (typeof TAMIL_NADU_DISTRICTS)[number];
export type CityWard = TamilNaduDistrict;
export const CITY_WARDS = TAMIL_NADU_DISTRICTS;

export interface DistrictGeoPoint {
  name: TamilNaduDistrict;
  lat: number;
  lon: number;
  x: number;
  y: number;
  majorHub?: boolean;
}

// Geographic projection onto 0..100 x 0..125 SVG viewBox
const LON_MIN = 76.1;
const LON_SPAN = 4.5;
const LAT_MAX = 13.7;
const LAT_SPAN = 5.8;

export function projectTnCoords(lat: number, lon: number): { x: number; y: number } {
  const x = Number((((lon - LON_MIN) / LON_SPAN) * 100).toFixed(2));
  const y = Number((((LAT_MAX - lat) / LAT_SPAN) * 125).toFixed(2));
  return { x, y };
}

const RAW_DISTRICT_COORDS: { name: TamilNaduDistrict; lat: number; lon: number; majorHub?: boolean }[] = [
  { name: 'Ariyalur', lat: 11.14, lon: 79.08 },
  { name: 'Chengalpattu', lat: 12.69, lon: 79.97 },
  { name: 'Chennai', lat: 13.08, lon: 80.27, majorHub: true },
  { name: 'Coimbatore', lat: 11.02, lon: 76.96, majorHub: true },
  { name: 'Cuddalore', lat: 11.75, lon: 79.77, majorHub: true },
  { name: 'Dharmapuri', lat: 12.13, lon: 78.16 },
  { name: 'Dindigul', lat: 10.37, lon: 77.98 },
  { name: 'Erode', lat: 11.34, lon: 77.72, majorHub: true },
  { name: 'Kallakurichi', lat: 11.74, lon: 78.96 },
  { name: 'Kanchipuram', lat: 12.83, lon: 79.7 },
  { name: 'Kanyakumari', lat: 8.18, lon: 77.45, majorHub: true },
  { name: 'Karur', lat: 10.96, lon: 78.08 },
  { name: 'Krishnagiri', lat: 12.52, lon: 78.21, majorHub: true },
  { name: 'Madurai', lat: 9.93, lon: 78.12, majorHub: true },
  { name: 'Mayiladuthurai', lat: 11.1, lon: 79.65 },
  { name: 'Nagapattinam', lat: 10.77, lon: 79.84 },
  { name: 'Namakkal', lat: 11.22, lon: 78.17 },
  { name: 'Nilgiris', lat: 11.41, lon: 76.7, majorHub: true },
  { name: 'Perambalur', lat: 11.23, lon: 78.88 },
  { name: 'Pudukkottai', lat: 10.38, lon: 78.82 },
  { name: 'Ramanathapuram', lat: 9.37, lon: 78.83, majorHub: true },
  { name: 'Ranipet', lat: 12.93, lon: 79.33 },
  { name: 'Salem', lat: 11.66, lon: 78.15, majorHub: true },
  { name: 'Sivaganga', lat: 9.85, lon: 78.48 },
  { name: 'Tenkasi', lat: 8.96, lon: 77.32 },
  { name: 'Thanjavur', lat: 10.79, lon: 79.14, majorHub: true },
  { name: 'Theni', lat: 10.01, lon: 77.48 },
  { name: 'Thoothukudi', lat: 8.76, lon: 78.13, majorHub: true },
  { name: 'Tiruchirappalli', lat: 10.79, lon: 78.7, majorHub: true },
  { name: 'Tirunelveli', lat: 8.71, lon: 77.76, majorHub: true },
  { name: 'Tirupattur', lat: 12.5, lon: 78.57 },
  { name: 'Tiruppur', lat: 11.11, lon: 77.34 },
  { name: 'Tiruvallur', lat: 13.14, lon: 79.91 },
  { name: 'Tiruvannamalai', lat: 12.23, lon: 79.07 },
  { name: 'Tiruvarur', lat: 10.77, lon: 79.64 },
  { name: 'Vellore', lat: 12.92, lon: 79.13, majorHub: true },
  { name: 'Villupuram', lat: 11.94, lon: 79.49 },
  { name: 'Virudhunagar', lat: 9.59, lon: 77.96 },
];

export const DISTRICT_GEO_POINTS: DistrictGeoPoint[] = RAW_DISTRICT_COORDS.map((d) => {
  const { x, y } = projectTnCoords(d.lat, d.lon);
  return { ...d, x, y };
});

export function getDistrictCoordinates(district: TamilNaduDistrict): { x: number; y: number } {
  const found = DISTRICT_GEO_POINTS.find((d) => d.name === district);
  return found ? { x: found.x, y: found.y } : { x: 58, y: 63 };
}

export function findNearestDistrict(x: number, y: number): TamilNaduDistrict {
  let best = DISTRICT_GEO_POINTS[0];
  let bestDist = Infinity;
  for (const d of DISTRICT_GEO_POINTS) {
    const dx = d.x - x;
    const dy = d.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best.name;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  ward?: CityWard;
  department?: MunicipalDepartment;
  createdAt: string;
}

export type IssueStatus = 'Open' | 'In Progress' | 'Resolved';

export type IssuePriority = 'Routine' | 'Elevated' | 'Safety Hazard';

export type IssueCategory =
  | 'Roads & Potholes'
  | 'Streetlights'
  | 'Storm Drains'
  | 'Parks & Trees'
  | 'Sanitation'
  | 'Sidewalks & Signage';

export type MunicipalDepartment =
  | 'Public Works - Paving'
  | 'Electrical Grid'
  | 'Stormwater & Sewers'
  | 'Parks & Forestry'
  | 'Sanitation Dept'
  | 'Traffic & Signage'
  | 'Unassigned';

export interface TimelineEntry {
  id: string;
  timestamp: string;
  label: string;
  actor: string;
  note?: string;
  statusSnapshot: IssueStatus;
}

export interface IssueComment {
  id: string;
  authorName: string;
  authorRole: 'Resident' | 'Municipal Crew';
  body: string;
  createdAt: string;
}

export interface PublicIssue {
  id: string;
  trackingId: string;
  title: string;
  description: string;
  category: IssueCategory;
  ward: CityWard;
  address: string;
  coordinates: {
    x: number;
    y: number;
  };
  status: IssueStatus;
  priority: IssuePriority;
  assignedDepartment: MunicipalDepartment;
  photoUrl: string | null;
  reporterName: string;
  upvotes: number;
  hasUpvoted?: boolean;
  comments: IssueComment[];
  timeline: TimelineEntry[];
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface CreateIssuePayload {
  title: string;
  description: string;
  category: IssueCategory;
  ward: CityWard;
  address: string;
  coordinates: { x: number; y: number };
  priority: IssuePriority;
  photoUrl: string | null;
}

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Roads & Potholes',
  'Streetlights',
  'Storm Drains',
  'Parks & Trees',
  'Sanitation',
  'Sidewalks & Signage',
];

export const MUNICIPAL_DEPARTMENTS: MunicipalDepartment[] = [
  'Unassigned',
  'Public Works - Paving',
  'Electrical Grid',
  'Stormwater & Sewers',
  'Parks & Forestry',
  'Sanitation Dept',
  'Traffic & Signage',
];

export const ASSIGNABLE_DEPARTMENTS: MunicipalDepartment[] = [
  'Public Works - Paving',
  'Electrical Grid',
  'Stormwater & Sewers',
  'Parks & Forestry',
  'Sanitation Dept',
  'Traffic & Signage',
];

export const CATEGORY_DEFAULT_DEPT: Record<IssueCategory, MunicipalDepartment> = {
  'Roads & Potholes': 'Public Works - Paving',
  Streetlights: 'Electrical Grid',
  'Storm Drains': 'Stormwater & Sewers',
  'Parks & Trees': 'Parks & Forestry',
  Sanitation: 'Sanitation Dept',
  'Sidewalks & Signage': 'Traffic & Signage',
};
