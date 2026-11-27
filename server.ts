import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import type {
  AuthUser,
  CityWard,
  IssueCategory,
  IssueComment,
  IssuePriority,
  IssueStatus,
  MunicipalDepartment,
  PublicIssue,
  TimelineEntry,
  UserRole,
} from './src/types.ts';

interface StoredIssue extends PublicIssue {
  reporterUserId?: string;
  upvotedBy: string[];
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  ward?: CityWard;
  department?: MunicipalDepartment;
  passwordHash: string;
  createdAt: string;
}

interface AuthConfigFile {
  employeeCodeHash?: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'reports.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const AUTH_CONFIG_FILE = path.join(DATA_DIR, 'auth-config.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const VALID_CATEGORIES = new Set<string>([
  'Roads & Potholes',
  'Streetlights',
  'Storm Drains',
  'Parks & Trees',
  'Sanitation',
  'Sidewalks & Signage',
]);

const VALID_WARDS = new Set<string>([
  'Maple Ward',
  'Oakridge',
  'Harborview',
  'Cedar Heights',
  'Civic Center',
]);

const VALID_STATUSES = new Set<string>(['Open', 'In Progress', 'Resolved']);
const VALID_PRIORITIES = new Set<string>(['Routine', 'Elevated', 'Safety Hazard']);
const VALID_DEPARTMENTS = new Set<string>([
  'Unassigned',
  'Public Works - Paving',
  'Electrical Grid',
  'Stormwater & Sewers',
  'Parks & Forestry',
  'Sanitation Dept',
  'Traffic & Signage',
]);

const DEFAULT_DEPT_BY_CATEGORY: Record<IssueCategory, MunicipalDepartment> = {
  'Roads & Potholes': 'Public Works - Paving',
  Streetlights: 'Electrical Grid',
  'Storm Drains': 'Stormwater & Sewers',
  'Parks & Trees': 'Parks & Forestry',
  Sanitation: 'Sanitation Dept',
  'Sidewalks & Signage': 'Traffic & Signage',
};

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(secret, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(user: AuthUser): string {
  const payload = {
    sub: user.id,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyTokenSignature(token: string): { sub: string; role: UserRole; exp: number } | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!timingSafeCompareStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      typeof decoded?.sub !== 'string' ||
      (decoded?.role !== 'citizen' && decoded?.role !== 'employee') ||
      typeof decoded?.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

function toAuthUser(user: StoredUser): AuthUser {
  const { passwordHash: _ph, ...rest } = user;
  return rest;
}

function createSeedIssues(): StoredIssue[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();

  return [
    {
      id: 'issue-2047',
      trackingId: 'CL-2047',
      title: 'Missing pedestrian yield sign at Civic Center crosswalk',
      description:
        'The reflective yield post at the north side of Municipal Way was sheared off during overnight freight delivery. Morning foot traffic has no advance warning sign for turning vehicles.',
      category: 'Sidewalks & Signage',
      ward: 'Civic Center',
      address: '100 Municipal Way & 4th Ave',
      coordinates: { x: 50, y: 49 },
      status: 'Open',
      priority: 'Safety Hazard',
      assignedDepartment: 'Traffic & Signage',
      photoUrl: null,
      reporterName: 'M. Alvarez',
      upvotes: 31,
      upvotedBy: [],
      comments: [
        {
          id: 'c-101',
          authorName: 'D. Chen',
          authorRole: 'Resident',
          body: 'Confirmed this morning at 8:15 AM. Anchor bolts are still protruding slightly above the sidewalk.',
          createdAt: hoursAgo(3),
        },
        {
          id: 'c-102',
          authorName: 'Traffic Operations Desk',
          authorRole: 'Municipal Crew',
          body: 'Flagged for priority sign crew inspection; temporary orange safety cone requested.',
          createdAt: hoursAgo(1.5),
        },
      ],
      timeline: [
        {
          id: 't-101',
          timestamp: hoursAgo(5),
          label: 'Report Submitted',
          actor: 'M. Alvarez (Resident)',
          note: 'Logged via CivicLedger web portal with intersection coordinates.',
          statusSnapshot: 'Open',
        },
        {
          id: 't-102',
          timestamp: hoursAgo(1.5),
          label: 'Safety Hazard Escalation',
          actor: 'Traffic Operations Desk',
          note: 'Assigned to Traffic & Signage crew for same-day temporary coning.',
          statusSnapshot: 'Open',
        },
      ],
      createdAt: hoursAgo(5),
      updatedAt: hoursAgo(1.5),
      resolvedAt: null,
    },
    {
      id: 'issue-2041',
      trackingId: 'CL-2041',
      title: 'Deep asphalt pothole along West 12th Street bike lane',
      description:
        'Roughly 18 inches wide and 4 inches deep next to the yellow curb. Loose asphalt chunks are scattering into the right travel lane and creating a hazard for cyclists.',
      category: 'Roads & Potholes',
      ward: 'Maple Ward',
      address: '412 W 12th St at Elm St',
      coordinates: { x: 26, y: 33 },
      status: 'In Progress',
      priority: 'Safety Hazard',
      assignedDepartment: 'Public Works - Paving',
      photoUrl: '/src/assets/images/issue_pothole_road_1795775228373.jpg',
      reporterName: 'R. Patel',
      upvotes: 24,
      upvotedBy: [],
      comments: [
        {
          id: 'c-201',
          authorName: 'Paving Crew #4',
          authorRole: 'Municipal Crew',
          body: 'Site marked with white utility paint. Hot-mix asphalt patch crew scheduled for tomorrow morning window.',
          createdAt: hoursAgo(6),
        },
      ],
      timeline: [
        {
          id: 't-201',
          timestamp: daysAgo(2),
          label: 'Report Submitted',
          actor: 'R. Patel (Resident)',
          statusSnapshot: 'Open',
        },
        {
          id: 't-202',
          timestamp: daysAgo(1),
          label: 'Verified & Triaged',
          actor: 'Dispatch Desk',
          note: 'Routed to Public Works - Paving.',
          statusSnapshot: 'Open',
        },
        {
          id: 't-203',
          timestamp: hoursAgo(6),
          label: 'Crew Dispatched',
          actor: 'Paving Crew #4',
          note: 'Perimeter cut and scheduled for hot-mix fill.',
          statusSnapshot: 'In Progress',
        },
      ],
      createdAt: daysAgo(2),
      updatedAt: hoursAgo(6),
      resolvedAt: null,
    },
    {
      id: 'issue-2044',
      trackingId: 'CL-2044',
      title: 'Clogged storm drain grate causing curb pooling',
      description:
        'Heavy wet leaf accumulation has sealed the curb inlet on Canal Ave. Standing rainwater extends three feet into the roadway after light rain.',
      category: 'Storm Drains',
      ward: 'Harborview',
      address: '88 Canal Ave near Pier 4',
      coordinates: { x: 75, y: 69 },
      status: 'Open',
      priority: 'Elevated',
      assignedDepartment: 'Stormwater & Sewers',
      photoUrl: '/src/assets/images/issue_drainage_flood_1795775227814.jpg',
      reporterName: 'L. Kowalski',
      upvotes: 18,
      upvotedBy: [],
      comments: [
        {
          id: 'c-301',
          authorName: 'S. Brooks',
          authorRole: 'Resident',
          body: 'Water is backing up onto the crosswalk ramp whenever delivery trucks pass.',
          createdAt: hoursAgo(4),
        },
      ],
      timeline: [
        {
          id: 't-301',
          timestamp: hoursAgo(14),
          label: 'Report Submitted',
          actor: 'L. Kowalski (Resident)',
          statusSnapshot: 'Open',
        },
      ],
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(4),
      resolvedAt: null,
    },
    {
      id: 'issue-2039',
      trackingId: 'CL-2039',
      title: 'Unlit cast-iron streetlight along Linden Terrace',
      description:
        'Lamp fixture #OT-114 has been completely dark for four consecutive evenings, leaving the sidewalk mid-block unlit between the corner crossings.',
      category: 'Streetlights',
      ward: 'Oakridge',
      address: '215 Linden Terrace',
      coordinates: { x: 66, y: 26 },
      status: 'Open',
      priority: 'Elevated',
      assignedDepartment: 'Electrical Grid',
      photoUrl: '/src/assets/images/issue_streetlight_out_1795775228467.jpg',
      reporterName: 'H. Takahashi',
      upvotes: 15,
      upvotedBy: [],
      comments: [],
      timeline: [
        {
          id: 't-401',
          timestamp: daysAgo(1),
          label: 'Report Submitted',
          actor: 'H. Takahashi (Resident)',
          note: 'Pole ID OT-114 recorded.',
          statusSnapshot: 'Open',
        },
      ],
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
      resolvedAt: null,
    },
    {
      id: 'issue-2036',
      trackingId: 'CL-2036',
      title: 'Broken wooden backrest slat on Cedar Park bench',
      description:
        'Second horizontal timber slat on the east-facing walkway bench snapped cleanly, leaving a splintered edge along the path.',
      category: 'Parks & Trees',
      ward: 'Cedar Heights',
      address: 'Cedar Grove Park, North Loop',
      coordinates: { x: 32, y: 74 },
      status: 'Resolved',
      priority: 'Routine',
      assignedDepartment: 'Parks & Forestry',
      photoUrl: '/src/assets/images/issue_park_bench_1795775229159.jpg',
      reporterName: 'E. Lindqvist',
      upvotes: 11,
      upvotedBy: [],
      comments: [
        {
          id: 'c-501',
          authorName: 'Parks Carpentry Unit',
          authorRole: 'Municipal Crew',
          body: 'Replaced damaged cedar slat with treated hardwood and stainless carriage bolts. Bench cleared for use.',
          createdAt: daysAgo(1),
        },
      ],
      timeline: [
        {
          id: 't-501',
          timestamp: daysAgo(4),
          label: 'Report Submitted',
          actor: 'E. Lindqvist (Resident)',
          statusSnapshot: 'Open',
        },
        {
          id: 't-502',
          timestamp: daysAgo(2),
          label: 'Crew Dispatched',
          actor: 'Parks Carpentry Unit',
          note: 'Replacement timber milled at city shop.',
          statusSnapshot: 'In Progress',
        },
        {
          id: 't-503',
          timestamp: daysAgo(1),
          label: 'Issue Resolved',
          actor: 'Parks Carpentry Unit',
          note: 'Bench repaired and inspected.',
          statusSnapshot: 'Resolved',
        },
      ],
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
      resolvedAt: daysAgo(1),
    },
    {
      id: 'issue-2032',
      trackingId: 'CL-2032',
      title: 'Overflowing public recycling bin at Maple Transit Stop',
      description:
        'Dual-stream waste receptacle beside the southbound bus shelter is full to capacity after the weekend street fair.',
      category: 'Sanitation',
      ward: 'Maple Ward',
      address: '305 Maple St & 10th Ave',
      coordinates: { x: 19, y: 47 },
      status: 'Resolved',
      priority: 'Routine',
      assignedDepartment: 'Sanitation Dept',
      photoUrl: null,
      reporterName: 'T. Okafor',
      upvotes: 9,
      upvotedBy: [],
      comments: [
        {
          id: 'c-601',
          authorName: 'Sanitation Route B',
          authorRole: 'Municipal Crew',
          body: 'Bin emptied, liner replaced, and surrounding sidewalk swept.',
          createdAt: daysAgo(3),
        },
      ],
      timeline: [
        {
          id: 't-601',
          timestamp: daysAgo(5),
          label: 'Report Submitted',
          actor: 'T. Okafor (Resident)',
          statusSnapshot: 'Open',
        },
        {
          id: 't-602',
          timestamp: daysAgo(3),
          label: 'Issue Resolved',
          actor: 'Sanitation Route B',
          note: 'Cleared on morning collection cycle.',
          statusSnapshot: 'Resolved',
        },
      ],
      createdAt: daysAgo(5),
      updatedAt: daysAgo(3),
      resolvedAt: daysAgo(3),
    },
  ];
}

let writeQueue = Promise.resolve();

async function ensureDir(): Promise<void> {
  if (!existsSync(DATA_DIR)) {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function ensureStore(): Promise<StoredIssue[]> {
  await ensureDir();
  if (!existsSync(DATA_FILE)) {
    const seed = createSeedIssues();
    await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredIssue[];
    }
  } catch {
    // Re-seed if corrupted
  }
  const seed = createSeedIssues();
  await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
  return seed;
}

async function ensureUsers(): Promise<StoredUser[]> {
  await ensureDir();
  if (!existsSync(USERS_FILE)) {
    await fs.writeFile(USERS_FILE, '[]', 'utf8');
    return [];
  }
  const raw = await fs.readFile(USERS_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

async function ensureAuthConfig(): Promise<AuthConfigFile> {
  await ensureDir();
  if (!existsSync(AUTH_CONFIG_FILE)) {
    return {};
  }
  try {
    const raw = await fs.readFile(AUTH_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? (parsed as AuthConfigFile) : {};
  } catch {
    return {};
  }
}

async function readIssues(): Promise<StoredIssue[]> {
  await writeQueue;
  return ensureStore();
}

async function readUsers(): Promise<StoredUser[]> {
  await writeQueue;
  return ensureUsers();
}

async function mutateIssues<T>(mutator: (issues: StoredIssue[]) => T): Promise<T> {
  const run = writeQueue.then(async () => {
    const issues = await ensureStore();
    const result = mutator(issues);
    const tmpFile = `${DATA_FILE}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(issues, null, 2), 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
    return result;
  });
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function mutateUsersAndConfig<T>(
  mutator: (ctx: { users: StoredUser[]; config: AuthConfigFile }) => T
): Promise<T> {
  const run = writeQueue.then(async () => {
    const users = await ensureUsers();
    const config = await ensureAuthConfig();
    const result = mutator({ users, config });

    const tmpUsers = `${USERS_FILE}.tmp`;
    await fs.writeFile(tmpUsers, JSON.stringify(users, null, 2), 'utf8');
    await fs.rename(tmpUsers, USERS_FILE);

    const tmpCfg = `${AUTH_CONFIG_FILE}.tmp`;
    await fs.writeFile(tmpCfg, JSON.stringify(config, null, 2), 'utf8');
    await fs.rename(tmpCfg, AUTH_CONFIG_FILE);

    return result;
  });
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function toPublicIssue(issue: StoredIssue, userId?: string): PublicIssue {
  const { reporterUserId: _uid, upvotedBy, ...rest } = issue;
  return {
    ...rest,
    hasUpvoted: userId ? upvotedBy.includes(userId) : false,
  };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

function generateTrackingNumber(existing: StoredIssue[]): string {
  let maxNum = 2048;
  for (const item of existing) {
    const match = /^CL-(\d+)$/.exec(item.trackingId);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n >= maxNum) maxNum = n + 1;
    }
  }
  return `CL-${maxNum}`;
}

async function resolveBearerUser(req: Request): Promise<AuthUser | null> {
  const authHeader = req.header('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifyTokenSignature(token);
  if (!payload) return null;

  const users = await readUsers();
  const found = users.find((u) => u.id === payload.sub);
  if (!found || found.role !== payload.role) return null;
  return toAuthUser(found);
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await resolveBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to perform this action.' });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

async function requireEmployee(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await resolveBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Municipal employee sign-in required.' });
      return;
    }
    if (user.role !== 'employee') {
      res.status(403).json({
        error: 'Access restricted to municipal employees. Sign in with an employee account.',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

async function startServer() {
  await ensureStore();
  await ensureUsers();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Auth Configuration Status (never exposes secrets)
  app.get('/api/auth/config', async (_req: Request, res: Response) => {
    try {
      const envCode = (process.env.EMPLOYEE_ACCESS_CODE ?? '').trim();
      const users = await readUsers();
      const cfg = await ensureAuthConfig();
      const hasAnyEmployee = users.some((u) => u.role === 'employee');
      const employeeBootstrapRequired =
        envCode.length === 0 && !cfg.employeeCodeHash && !hasAnyEmployee;

      res.json({
        employeeBootstrapRequired,
        envCodeConfigured: envCode.length > 0,
      });
    } catch (err) {
      console.error('GET /api/auth/config failed:', err);
      res.status(500).json({ error: 'Unable to check authentication configuration.' });
    }
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const user = await resolveBearerUser(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const role = body.role === 'employee' ? 'employee' : body.role === 'citizen' ? 'citizen' : null;
      const name = sanitizeText(body.name, 60);
      const email = sanitizeText(body.email, 120).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const ward = sanitizeText(body.ward, 64) as CityWard;
      const department = sanitizeText(body.department, 64) as MunicipalDepartment;
      const accessCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';

      if (!role) {
        res.status(400).json({ error: 'Select either Citizen or Municipal Employee.' });
        return;
      }
      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
        return;
      }

      if (role === 'citizen' && ward && !VALID_WARDS.has(ward)) {
        res.status(400).json({ error: 'Please select a valid neighborhood ward.' });
        return;
      }

      if (role === 'employee') {
        if (!department || department === 'Unassigned' || !VALID_DEPARTMENTS.has(department)) {
          res.status(400).json({ error: 'Please select your municipal department.' });
          return;
        }
      }

      const envCode = (process.env.EMPLOYEE_ACCESS_CODE ?? '').trim();

      const outcome = await mutateUsersAndConfig<{
        error?: { status: number; message: string };
        user?: StoredUser;
      }>(({ users, config }) => {
        if (users.some((u) => u.email === email)) {
          return {
            error: { status: 409, message: 'An account with that email already exists.' },
          };
        }

        if (role === 'employee') {
          const hasAnyEmployee = users.some((u) => u.role === 'employee');

          if (envCode.length > 0) {
            // Environment secret takes precedence
            if (!accessCode || !timingSafeCompareStrings(accessCode, envCode)) {
              return {
                error: {
                  status: 403,
                  message: 'Invalid Municipal Employee access code.',
                },
              };
            }
          } else if (config.employeeCodeHash) {
            if (!accessCode || !verifySecret(accessCode, config.employeeCodeHash)) {
              return {
                error: {
                  status: 403,
                  message: 'Invalid Municipal Employee access code.',
                },
              };
            }
          } else if (!hasAnyEmployee) {
            // First-run atomic bootstrap: first employee sets the shared crew access code
            if (accessCode.length < 6 || accessCode.length > 64) {
              return {
                error: {
                  status: 400,
                  message:
                    'Set a Crew Access Code (6–64 characters) for future municipal employee signups.',
                },
              };
            }
            config.employeeCodeHash = hashSecret(accessCode);
          } else {
            return {
              error: {
                status: 403,
                message: 'Employee registration requires an access code.',
              },
            };
          }
        }

        const newUser: StoredUser = {
          id: `usr-${crypto.randomUUID()}`,
          name,
          email,
          role,
          ward: role === 'citizen' ? (ward || 'Civic Center') : undefined,
          department: role === 'employee' ? department : undefined,
          passwordHash: hashSecret(password),
          createdAt: new Date().toISOString(),
        };
        users.push(newUser);
        return { user: newUser };
      });

      if (outcome.error || !outcome.user) {
        res.status(outcome.error?.status ?? 400).json({ error: outcome.error?.message });
        return;
      }

      const authUser = toAuthUser(outcome.user);
      const token = signToken(authUser);
      res.status(201).json({ token, user: authUser });
    } catch (err) {
      console.error('POST /api/auth/signup failed:', err);
      res.status(500).json({ error: 'Unable to create account.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const email = sanitizeText(body.email, 120).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const expectedRole =
        body.role === 'employee' ? 'employee' : body.role === 'citizen' ? 'citizen' : null;

      if (!isValidEmail(email) || password.length === 0) {
        res.status(400).json({ error: 'Enter your email and password.' });
        return;
      }

      const users = await readUsers();
      const found = users.find((u) => u.email === email);
      if (!found || !verifySecret(password, found.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      if (expectedRole && found.role !== expectedRole) {
        const actualLabel = found.role === 'employee' ? 'Municipal Employee' : 'Citizen';
        res.status(403).json({
          error: `This email is registered as a ${actualLabel} account. Switch to ${actualLabel} sign-in.`,
        });
        return;
      }

      const authUser = toAuthUser(found);
      const token = signToken(authUser);
      res.json({ token, user: authUser });
    } catch (err) {
      console.error('POST /api/auth/login failed:', err);
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  });

  // Public Issue Read Routes (no PII exposed)
  app.get('/api/issues', async (req: Request, res: Response) => {
    try {
      const user = await resolveBearerUser(req);
      const status = sanitizeText(req.query.status, 32);
      const category = sanitizeText(req.query.category, 64);
      const ward = sanitizeText(req.query.ward, 64);
      const q = sanitizeText(req.query.q, 100).toLowerCase();

      const all = await readIssues();
      const filtered = all.filter((item) => {
        if (status && status !== 'All' && item.status !== status) return false;
        if (category && category !== 'All' && item.category !== category) return false;
        if (ward && ward !== 'All' && item.ward !== ward) return false;
        if (q) {
          const hay = `${item.trackingId} ${item.title} ${item.description} ${item.address} ${item.ward} ${item.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      res.json({
        issues: filtered.map((item) => toPublicIssue(item, user?.id)),
      });
    } catch (err) {
      console.error('GET /api/issues failed:', err);
      res.status(500).json({ error: 'Unable to load reported problems.' });
    }
  });

  app.get('/api/issues/:id', async (req: Request, res: Response) => {
    try {
      const user = await resolveBearerUser(req);
      const lookup = sanitizeText(req.params.id, 64).toUpperCase();
      const all = await readIssues();
      const found = all.find(
        (item) => item.id.toUpperCase() === lookup || item.trackingId.toUpperCase() === lookup
      );
      if (!found) {
        res.status(404).json({ error: 'Report not found for that tracking ID.' });
        return;
      }
      res.json({ issue: toPublicIssue(found, user?.id) });
    } catch (err) {
      console.error('GET /api/issues/:id failed:', err);
      res.status(500).json({ error: 'Unable to look up report.' });
    }
  });

  // Authenticated Issue Creation (Citizen or Employee)
  app.post('/api/issues', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const body = req.body ?? {};
      const title = sanitizeText(body.title, 140);
      const description = sanitizeText(body.description, 1500);
      const category = sanitizeText(body.category, 64) as IssueCategory;
      const ward = sanitizeText(body.ward, 64) as CityWard;
      const address = sanitizeText(body.address, 180);
      const priority = (sanitizeText(body.priority, 32) || 'Routine') as IssuePriority;

      if (title.length < 6) {
        res.status(400).json({ error: 'Please provide a clear title (at least 6 characters).' });
        return;
      }
      if (description.length < 12) {
        res.status(400).json({ error: 'Please describe the problem in at least 12 characters.' });
        return;
      }
      if (!VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Please select a valid problem category.' });
        return;
      }
      if (!VALID_WARDS.has(ward)) {
        res.status(400).json({ error: 'Please select a valid neighborhood ward.' });
        return;
      }
      if (address.length < 4) {
        res.status(400).json({ error: 'Please provide a street address or cross-street.' });
        return;
      }
      if (!VALID_PRIORITIES.has(priority)) {
        res.status(400).json({ error: 'Invalid priority level.' });
        return;
      }

      const rawCoords = body.coordinates ?? {};
      const x = typeof rawCoords.x === 'number' && Number.isFinite(rawCoords.x)
        ? Math.max(6, Math.min(94, Math.round(rawCoords.x)))
        : 50;
      const y = typeof rawCoords.y === 'number' && Number.isFinite(rawCoords.y)
        ? Math.max(8, Math.min(92, Math.round(rawCoords.y)))
        : 50;

      let photoUrl: string | null = null;
      if (typeof body.photoUrl === 'string' && body.photoUrl.length > 0) {
        if (
          (body.photoUrl.startsWith('data:image/jpeg;base64,') ||
            body.photoUrl.startsWith('data:image/png;base64,') ||
            body.photoUrl.startsWith('data:image/webp;base64,')) &&
          body.photoUrl.length <= 650000
        ) {
          photoUrl = body.photoUrl;
        }
      }

      const actorRoleLabel = user.role === 'employee' ? 'Municipal Crew' : 'Resident';

      const created = await mutateIssues((issues) => {
        const nowIso = new Date().toISOString();
        const trackingId = generateTrackingNumber(issues);
        const id = `issue-${trackingId.toLowerCase()}-${Date.now().toString(36)}`;
        const dept = DEFAULT_DEPT_BY_CATEGORY[category] ?? 'Unassigned';

        const newIssue: StoredIssue = {
          id,
          trackingId,
          title,
          description,
          category,
          ward,
          address,
          coordinates: { x, y },
          status: 'Open',
          priority,
          assignedDepartment: dept,
          photoUrl,
          reporterName: user.name,
          reporterUserId: user.id,
          upvotes: 1,
          upvotedBy: [user.id],
          comments: [],
          timeline: [
            {
              id: `t-${Date.now()}`,
              timestamp: nowIso,
              label: 'Report Submitted',
              actor: `${user.name} (${actorRoleLabel})`,
              note: `Routed to ${dept}.`,
              statusSnapshot: 'Open',
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
          resolvedAt: null,
        };

        issues.unshift(newIssue);
        return newIssue;
      });

      res.status(201).json({ issue: toPublicIssue(created, user.id) });
    } catch (err) {
      console.error('POST /api/issues failed:', err);
      res.status(500).json({ error: 'Unable to submit report.' });
    }
  });

  // Authenticated Upvote Toggle
  app.post('/api/issues/:id/upvote', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const targetId = sanitizeText(req.params.id, 64);

      const updated = await mutateIssues((issues) => {
        const found = issues.find((item) => item.id === targetId || item.trackingId === targetId);
        if (!found) return null;

        const idx = found.upvotedBy.indexOf(user.id);
        if (idx >= 0) {
          found.upvotedBy.splice(idx, 1);
          found.upvotes = Math.max(0, found.upvotes - 1);
        } else {
          found.upvotedBy.push(user.id);
          found.upvotes += 1;
        }
        return found;
      });

      if (!updated) {
        res.status(404).json({ error: 'Issue not found.' });
        return;
      }

      res.json({ issue: toPublicIssue(updated, user.id) });
    } catch (err) {
      console.error('POST /api/issues/:id/upvote failed:', err);
      res.status(500).json({ error: 'Unable to update endorsement.' });
    }
  });

  // Authenticated Field Note Commenting (Role & Name derived strictly on server)
  app.post('/api/issues/:id/comments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const targetId = sanitizeText(req.params.id, 64);
      const bodyText = sanitizeText(req.body?.body, 800);

      if (bodyText.length < 3) {
        res.status(400).json({ error: 'Note must be at least 3 characters.' });
        return;
      }

      const updated = await mutateIssues((issues) => {
        const found = issues.find((item) => item.id === targetId || item.trackingId === targetId);
        if (!found) return null;

        const nowIso = new Date().toISOString();
        const comment: IssueComment = {
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          authorName: user.name,
          authorRole: user.role === 'employee' ? 'Municipal Crew' : 'Resident',
          body: bodyText,
          createdAt: nowIso,
        };
        found.comments.push(comment);
        found.updatedAt = nowIso;
        return found;
      });

      if (!updated) {
        res.status(404).json({ error: 'Issue not found.' });
        return;
      }

      res.status(201).json({ issue: toPublicIssue(updated, user.id) });
    } catch (err) {
      console.error('POST /api/issues/:id/comments failed:', err);
      res.status(500).json({ error: 'Unable to post note.' });
    }
  });

  // Employee-Only Municipal Triage Route
  app.patch('/api/issues/:id/triage', requireEmployee, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const targetId = sanitizeText(req.params.id, 64);
      const status = sanitizeText(req.body?.status, 32) as IssueStatus;
      const priority = sanitizeText(req.body?.priority, 32) as IssuePriority;
      const assignedDepartment = sanitizeText(req.body?.assignedDepartment, 64) as MunicipalDepartment;
      const officialNote = sanitizeText(req.body?.officialNote, 600);

      if (status && !VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      if (priority && !VALID_PRIORITIES.has(priority)) {
        res.status(400).json({ error: 'Invalid priority value.' });
        return;
      }
      if (assignedDepartment && !VALID_DEPARTMENTS.has(assignedDepartment)) {
        res.status(400).json({ error: 'Invalid department value.' });
        return;
      }

      const actorLabel = `${user.name} (${user.department || 'Municipal Crew'})`;

      const updated = await mutateIssues((issues) => {
        const found = issues.find((item) => item.id === targetId || item.trackingId === targetId);
        if (!found) return null;

        const nowIso = new Date().toISOString();
        const prevStatus = found.status;
        if (status) found.status = status;
        if (priority) found.priority = priority;
        if (assignedDepartment) found.assignedDepartment = assignedDepartment;

        if (found.status === 'Resolved' && !found.resolvedAt) {
          found.resolvedAt = nowIso;
        } else if (found.status !== 'Resolved') {
          found.resolvedAt = null;
        }

        let label = 'Triage Updated';
        if (found.status !== prevStatus) {
          if (found.status === 'In Progress') label = 'Crew Dispatched';
          else if (found.status === 'Resolved') label = 'Issue Resolved';
          else label = 'Reopened for Inspection';
        }

        const timelineEntry: TimelineEntry = {
          id: `t-${Date.now()}`,
          timestamp: nowIso,
          label,
          actor: actorLabel,
          note: officialNote || `Assigned to ${found.assignedDepartment} (${found.priority}).`,
          statusSnapshot: found.status,
        };
        found.timeline.push(timelineEntry);

        if (officialNote) {
          found.comments.push({
            id: `c-${Date.now()}`,
            authorName: actorLabel,
            authorRole: 'Municipal Crew',
            body: officialNote,
            createdAt: nowIso,
          });
        }

        found.updatedAt = nowIso;
        return found;
      });

      if (!updated) {
        res.status(404).json({ error: 'Issue not found.' });
        return;
      }

      res.json({ issue: toPublicIssue(updated, user.id) });
    } catch (err) {
      console.error('PATCH /api/issues/:id/triage failed:', err);
      res.status(500).json({ error: 'Unable to update triage record.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});
