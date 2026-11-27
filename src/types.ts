export type UserRole = 'citizen' | 'employee';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  ward?: CityWard;
  department?: MunicipalDepartment;
  createdAt: string;
}

export interface AuthConfigStatus {
  employeeBootstrapRequired: boolean;
  envCodeConfigured: boolean;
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

export type CityWard =
  | 'Maple Ward'
  | 'Oakridge'
  | 'Harborview'
  | 'Cedar Heights'
  | 'Civic Center';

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

export const CITY_WARDS: CityWard[] = [
  'Maple Ward',
  'Oakridge',
  'Harborview',
  'Cedar Heights',
  'Civic Center',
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
