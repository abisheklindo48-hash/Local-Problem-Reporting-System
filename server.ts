import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type {
  CityWard,
  IssueCategory,
  IssueComment,
  IssuePriority,
  IssueStatus,
  MunicipalDepartment,
  PublicIssue,
  TimelineEntry,
} from './src/types.ts';

interface StoredIssue extends PublicIssue {
  reporterEmail?: string;
  upvotedBy: string[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'reports.json');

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

async function ensureStore(): Promise<StoredIssue[]> {
  if (!existsSync(DATA_DIR)) {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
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

async function readIssues(): Promise<StoredIssue[]> {
  await writeQueue;
  return ensureStore();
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

function toPublicIssue(issue: StoredIssue, voterId?: string): PublicIssue {
  const { reporterEmail: _email, upvotedBy, ...rest } = issue;
  return {
    ...rest,
    hasUpvoted: voterId ? upvotedBy.includes(voterId) : false,
  };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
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

async function startServer() {
  await ensureStore();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/issues', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64);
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
        issues: filtered.map((item) => toPublicIssue(item, voterId)),
      });
    } catch (err) {
      console.error('GET /api/issues failed:', err);
      res.status(500).json({ error: 'Unable to load reported problems.' });
    }
  });

  app.get('/api/issues/:id', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64);
      const lookup = sanitizeText(req.params.id, 64).toUpperCase();
      const all = await readIssues();
      const found = all.find(
        (item) => item.id.toUpperCase() === lookup || item.trackingId.toUpperCase() === lookup
      );
      if (!found) {
        res.status(404).json({ error: 'Report not found for that tracking ID.' });
        return;
      }
      res.json({ issue: toPublicIssue(found, voterId) });
    } catch (err) {
      console.error('GET /api/issues/:id failed:', err);
      res.status(500).json({ error: 'Unable to look up report.' });
    }
  });

  app.post('/api/issues', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64);
      const body = req.body ?? {};
      const title = sanitizeText(body.title, 140);
      const description = sanitizeText(body.description, 1500);
      const category = sanitizeText(body.category, 64) as IssueCategory;
      const ward = sanitizeText(body.ward, 64) as CityWard;
      const address = sanitizeText(body.address, 180);
      const priority = (sanitizeText(body.priority, 32) || 'Routine') as IssuePriority;
      const reporterName = sanitizeText(body.reporterName, 60) || 'Anonymous Resident';
      const reporterEmail = sanitizeText(body.reporterEmail, 120);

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
          body.photoUrl.startsWith('data:image/') &&
          body.photoUrl.length <= 650000
        ) {
          photoUrl = body.photoUrl;
        }
      }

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
          reporterName,
          reporterEmail: reporterEmail || undefined,
          upvotes: 1,
          upvotedBy: voterId ? [voterId] : [],
          comments: [],
          timeline: [
            {
              id: `t-${Date.now()}`,
              timestamp: nowIso,
              label: 'Report Submitted',
              actor: `${reporterName} (Resident)`,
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

      res.status(201).json({ issue: toPublicIssue(created, voterId) });
    } catch (err) {
      console.error('POST /api/issues failed:', err);
      res.status(500).json({ error: 'Unable to submit report.' });
    }
  });

  app.post('/api/issues/:id/upvote', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64) || 'guest-browser';
      const targetId = sanitizeText(req.params.id, 64);

      const updated = await mutateIssues((issues) => {
        const found = issues.find((item) => item.id === targetId || item.trackingId === targetId);
        if (!found) return null;

        const idx = found.upvotedBy.indexOf(voterId);
        if (idx >= 0) {
          found.upvotedBy.splice(idx, 1);
          found.upvotes = Math.max(0, found.upvotes - 1);
        } else {
          found.upvotedBy.push(voterId);
          found.upvotes += 1;
        }
        return found;
      });

      if (!updated) {
        res.status(404).json({ error: 'Issue not found.' });
        return;
      }

      res.json({ issue: toPublicIssue(updated, voterId) });
    } catch (err) {
      console.error('POST /api/issues/:id/upvote failed:', err);
      res.status(500).json({ error: 'Unable to update endorsement.' });
    }
  });

  app.post('/api/issues/:id/comments', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64);
      const targetId = sanitizeText(req.params.id, 64);
      const authorName = sanitizeText(req.body?.authorName, 60) || 'Neighborhood Resident';
      const authorRole = req.body?.authorRole === 'Municipal Crew' ? 'Municipal Crew' : 'Resident';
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
          authorName,
          authorRole,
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

      res.status(201).json({ issue: toPublicIssue(updated, voterId) });
    } catch (err) {
      console.error('POST /api/issues/:id/comments failed:', err);
      res.status(500).json({ error: 'Unable to post note.' });
    }
  });

  app.patch('/api/issues/:id/triage', async (req: Request, res: Response) => {
    try {
      const voterId = sanitizeText(req.header('x-voter-id'), 64);
      const targetId = sanitizeText(req.params.id, 64);
      const status = sanitizeText(req.body?.status, 32) as IssueStatus;
      const priority = sanitizeText(req.body?.priority, 32) as IssuePriority;
      const assignedDepartment = sanitizeText(req.body?.assignedDepartment, 64) as MunicipalDepartment;
      const officialNote = sanitizeText(req.body?.officialNote, 600);
      const actorName = sanitizeText(req.body?.actorName, 60) || 'Municipal Triage Desk';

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
          actor: actorName,
          note: officialNote || `Assigned to ${found.assignedDepartment} (${found.priority}).`,
          statusSnapshot: found.status,
        };
        found.timeline.push(timelineEntry);

        if (officialNote) {
          found.comments.push({
            id: `c-${Date.now()}`,
            authorName: actorName,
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

      res.json({ issue: toPublicIssue(updated, voterId) });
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
