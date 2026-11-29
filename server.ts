import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  ADMIN_EMAIL,
  hashPassword,
  requireAdminDirect,
  requireAuth,
  requireGate,
  signToken,
  verifyPassword,
  verifyPlaintextTimingSafe,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { db, getSetting, setSetting } from './server/db.ts';

dotenv.config();

const ALLOWED_CATEGORIES = new Set([
  'Out-of-Court Dispute Settlement',
  'Contract & Asset Recovery',
  'Urgent Crisis Intervention',
  'Private Mediation & Negotiation',
  'Executive & Family Shielding',
]);

const ALLOWED_URGENCIES = new Set(['Standard', 'Priority', 'Critical']);

const ALLOWED_STATUSES = new Set([
  'Submitted',
  'Under Review',
  'Active Resolution',
  'Awaiting Client',
  'Resolved',
]);

const ALLOWED_CALLBACK_STATUSES = new Set(['Pending', 'Contacted', 'Closed']);

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function getEnvGatePassword(): string {
  return (process.env.SITE_GATE_PASSWORD ?? '').trim();
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function getGateSetupStatus() {
  const envGate = getEnvGatePassword();
  const envAdmin = getEnvAdminPasscode();
  const dbSiteHash = getSetting('site_password_hash');
  const adminRow = db
    .prepare('SELECT id FROM users WHERE email = ? AND role = ?')
    .get(ADMIN_EMAIL, 'admin') as { id: string } | undefined;

  const siteGateConfigured = Boolean(envGate || dbSiteHash);
  const adminClaimed = Boolean(envAdmin || adminRow);

  return {
    initialized: siteGateConfigured && adminClaimed,
    siteGateConfigured,
    adminClaimed,
    envGateManaged: Boolean(envGate),
    envAdminManaged: Boolean(envAdmin),
    adminEmail: ADMIN_EMAIL,
  };
}

function issueGateToken(): string {
  const gateVersion = getSetting('gate_version') ?? '1';
  return signToken({ type: 'gate', gateVersion }, 60 * 60 * 12);
}

function generateCaseCode(): string {
  for (let i = 0; i < 8; i++) {
    const num = 1000 + crypto.randomInt(9000);
    const code = `DC-${num}`;
    const existing = db.prepare('SELECT id FROM cases WHERE case_code = ?').get(code);
    if (!existing) return code;
  }
  return `DC-${Date.now().toString().slice(-6)}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Gate status (safe metadata only)
  app.get('/api/gate/status', (_req, res) => {
    res.json(getGateSetupStatus());
  });

  // First-run atomic setup route (locks itself once claimed or when env secrets are configured)
  app.post('/api/setup/initialize', (req, res) => {
    const status = getGateSetupStatus();
    if (status.initialized) {
      res.status(409).json({ error: 'Setup is already complete. Please enter the site password.' });
      return;
    }

    const sitePassword = typeof req.body?.sitePassword === 'string' ? req.body.sitePassword : '';
    const adminPassword = typeof req.body?.adminPassword === 'string' ? req.body.adminPassword : '';
    const adminPhone = cleanString(req.body?.adminPhone, 25) || '+91 80 3588 9513';

    if (!status.siteGateConfigured && sitePassword.length < 4) {
      res.status(400).json({ error: 'Site access password must be at least 4 characters.' });
      return;
    }
    if (!status.adminClaimed && adminPassword.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    const runSetup = db.transaction(() => {
      const freshStatus = getGateSetupStatus();
      if (freshStatus.initialized) {
        throw new Error('ALREADY_INITIALIZED');
      }

      if (!freshStatus.siteGateConfigured) {
        setSetting('site_password_hash', hashPassword(sitePassword));
        setSetting('gate_version', '1');
      }

      let adminRow = db
        .prepare('SELECT id, email, full_name, phone, role, created_at FROM users WHERE email = ?')
        .get(ADMIN_EMAIL) as
        | {
            id: string;
            email: string;
            full_name: string;
            phone: string;
            role: 'client' | 'admin';
            created_at: string;
          }
        | undefined;

      if (!adminRow && !freshStatus.envAdminManaged) {
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        db.prepare(
          `INSERT INTO users (id, email, full_name, phone, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?, 'admin', ?)`
        ).run(id, ADMIN_EMAIL, 'Deluxe Care Command', adminPhone, hashPassword(adminPassword), createdAt);

        adminRow = {
          id,
          email: ADMIN_EMAIL,
          full_name: 'Deluxe Care Command',
          phone: adminPhone,
          role: 'admin',
          created_at: createdAt,
        };
      }

      return adminRow;
    });

    try {
      const adminRow = runSetup();
      const gateToken = issueGateToken();
      const sessionToken = adminRow
        ? signToken({ type: 'session', userId: adminRow.id, role: 'admin' }, 60 * 60 * 12)
        : null;

      res.status(201).json({
        gateToken,
        token: sessionToken,
        user: adminRow
          ? {
              id: adminRow.id,
              email: adminRow.email,
              fullName: adminRow.full_name,
              phone: adminRow.phone,
              role: adminRow.role,
              createdAt: adminRow.created_at,
            }
          : null,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_INITIALIZED') {
        res.status(409).json({ error: 'Setup is already complete.' });
        return;
      }
      res.status(500).json({ error: 'Unable to initialize access credentials.' });
    }
  });

  // Verify Website Entry Password
  app.post('/api/gate/verify', (req, res) => {
    const status = getGateSetupStatus();
    if (!status.siteGateConfigured) {
      res.status(409).json({ error: 'Site password is not configured yet. Complete initial setup first.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the website access password.' });
      return;
    }

    const envGate = getEnvGatePassword();
    let valid = false;
    if (envGate) {
      valid = verifyPlaintextTimingSafe(password, envGate);
    } else {
      const storedHash = getSetting('site_password_hash');
      valid = storedHash ? verifyPassword(password, storedHash) : false;
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect website access password.' });
      return;
    }

    res.json({
      gateToken: issueGateToken(),
    });
  });

  // Public info for unlocked website
  app.get('/api/public/info', requireGate, (_req, res) => {
    res.json({
      brandName: 'DELUXE CARE',
      quote: "DON'T CRY, WE WILL DO IT FOR YOU.",
      topic: "WE CAN DO WHAT COURT COULDN'T DO.",
      hotlinePhone: getSetting('hotline_phone') ?? '+91 80 3588 9513',
      hotlineHours: getSetting('hotline_hours') ?? '24/7 Urgent Dispatch · Mon–Sun',
      supportEmail: getSetting('support_email') ?? ADMIN_EMAIL,
    });
  });

  // Dedicated Admin Control Website Login (bypasses public site password gate)
  app.post('/api/admin/login', (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (email !== ADMIN_EMAIL || !password) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const envAdmin = getEnvAdminPasscode();
    let userRow = db
      .prepare('SELECT id, email, full_name, phone, password_hash, role, created_at FROM users WHERE email = ? AND role = ?')
      .get(ADMIN_EMAIL, 'admin') as
      | {
          id: string;
          email: string;
          full_name: string;
          phone: string;
          password_hash: string;
          role: 'client' | 'admin';
          created_at: string;
        }
      | undefined;

    if (envAdmin) {
      if (!verifyPlaintextTimingSafe(password, envAdmin)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      if (!userRow) {
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const hotline = getSetting('hotline_phone') ?? '+91 80 3588 9513';
        db.prepare(
          `INSERT INTO users (id, email, full_name, phone, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?, 'admin', ?)`
        ).run(id, ADMIN_EMAIL, 'Deluxe Care Command', hotline, hashPassword(envAdmin), createdAt);
        userRow = {
          id,
          email: ADMIN_EMAIL,
          full_name: 'Deluxe Care Command',
          phone: hotline,
          password_hash: '',
          role: 'admin',
          created_at: createdAt,
        };
      }
    } else {
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
    }

    const token = signToken(
      { type: 'session', userId: userRow.id, role: 'admin' },
      60 * 60 * 12
    );

    res.json({
      token,
      gateToken: getGateSetupStatus().siteGateConfigured ? issueGateToken() : null,
      user: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        phone: userRow.phone,
        role: userRow.role,
        createdAt: userRow.created_at,
      },
      publicInfo: {
        brandName: 'DELUXE CARE',
        quote: "DON'T CRY, WE WILL DO IT FOR YOU.",
        topic: "WE CAN DO WHAT COURT COULDN'T DO.",
        hotlinePhone: getSetting('hotline_phone') ?? '+91 80 3588 9513',
        hotlineHours: getSetting('hotline_hours') ?? '24/7 Urgent Dispatch · Mon–Sun',
        supportEmail: getSetting('support_email') ?? ADMIN_EMAIL,
      },
    });
  });

  app.get('/api/admin/public-info', requireAdminDirect, (_req, res) => {
    res.json({
      brandName: 'DELUXE CARE',
      quote: "DON'T CRY, WE WILL DO IT FOR YOU.",
      topic: "WE CAN DO WHAT COURT COULDN'T DO.",
      hotlinePhone: getSetting('hotline_phone') ?? '+91 80 3588 9513',
      hotlineHours: getSetting('hotline_hours') ?? '24/7 Urgent Dispatch · Mon–Sun',
      supportEmail: getSetting('support_email') ?? ADMIN_EMAIL,
    });
  });

  app.get('/api/admin/overview', requireAdminDirect, (_req, res) => {
    const counts = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM cases) AS total_cases,
           (SELECT COUNT(*) FROM cases WHERE status != 'Resolved') AS open_cases,
           (SELECT COUNT(*) FROM cases WHERE status = 'Resolved') AS resolved_cases,
           (SELECT COUNT(*) FROM callback_requests WHERE status = 'Pending') AS pending_callbacks,
           (SELECT COUNT(*) FROM case_messages) AS total_messages,
           (SELECT COUNT(*) FROM users WHERE role = 'client') AS total_clients`
      )
      .get() as {
      total_cases: number;
      open_cases: number;
      resolved_cases: number;
      pending_callbacks: number;
      total_messages: number;
      total_clients: number;
    };

    const recentMessages = db
      .prepare(
        `SELECT m.id, m.case_id, m.sender_role, m.sender_name, m.body, m.created_at,
                c.case_code, c.title AS case_title, c.status AS case_status, u.full_name AS client_name
         FROM case_messages m
         JOIN cases c ON c.id = m.case_id
         JOIN users u ON u.id = c.client_id
         ORDER BY m.created_at DESC
         LIMIT 25`
      )
      .all();

    res.json({ counts, recentMessages });
  });

  // Public Callback Request (after passing site gate)
  app.post('/api/callbacks', requireGate, (req, res) => {
    const name = cleanString(req.body?.name, 100);
    const phone = cleanString(req.body?.phone, 30);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const summary = cleanString(req.body?.summary, 1000);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'Please enter a valid callback phone number.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (summary.length < 10) {
      res.status(400).json({ error: 'Please briefly describe how our team can help (at least 10 characters).' });
      return;
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO callback_requests (id, name, phone, email, summary, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'Pending', ?)`
    ).run(id, name, phone, email, summary, createdAt);

    res.status(201).json({
      id,
      message: 'Callback request logged. Our response desk will reach out shortly.',
    });
  });

  // Client Self-Signup
  app.post('/api/auth/signup', requireGate, (req, res) => {
    const fullName = cleanString(req.body?.fullName, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const phone = cleanString(req.body?.phone, 30);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (email === ADMIN_EMAIL) {
      res.status(403).json({ error: 'This email is reserved for the Deluxe Care administrator.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'Please provide a phone number where we can reach you.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, email, full_name, phone, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, 'client', ?)`
    ).run(id, email, fullName, phone, passwordHash, createdAt);

    const token = signToken({ type: 'session', userId: id, role: 'client' }, 60 * 60 * 12);

    res.status(201).json({
      token,
      user: {
        id,
        email,
        fullName,
        phone,
        role: 'client' as const,
        createdAt,
      },
    });
  });

  // Client & Admin Login
  app.post('/api/auth/login', requireGate, (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const envAdmin = getEnvAdminPasscode();
    let userRow = db
      .prepare('SELECT id, email, full_name, phone, password_hash, role, created_at FROM users WHERE email = ?')
      .get(email) as
      | {
          id: string;
          email: string;
          full_name: string;
          phone: string;
          password_hash: string;
          role: 'client' | 'admin';
          created_at: string;
        }
      | undefined;

    if (email === ADMIN_EMAIL && envAdmin) {
      if (!verifyPlaintextTimingSafe(password, envAdmin)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (!userRow) {
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const hotline = getSetting('hotline_phone') ?? '+91 80 3588 9513';
        db.prepare(
          `INSERT INTO users (id, email, full_name, phone, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?, 'admin', ?)`
        ).run(id, ADMIN_EMAIL, 'Deluxe Care Command', hotline, hashPassword(envAdmin), createdAt);
        userRow = {
          id,
          email: ADMIN_EMAIL,
          full_name: 'Deluxe Care Command',
          phone: hotline,
          password_hash: '',
          role: 'admin',
          created_at: createdAt,
        };
      }
    } else {
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
    }

    const token = signToken(
      { type: 'session', userId: userRow.id, role: userRow.role },
      60 * 60 * 12
    );

    res.json({
      token,
      user: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        phone: userRow.phone,
        role: userRow.role,
        createdAt: userRow.created_at,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // List Cases (Client sees only their cases; Admin sees all cases)
  app.get('/api/cases', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    if (user.role === 'admin') {
      const rows = db
        .prepare(
          `SELECT c.*, u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone,
                  (SELECT COUNT(*) FROM case_messages m WHERE m.case_id = c.id) AS message_count,
                  (SELECT m2.created_at FROM case_messages m2 WHERE m2.case_id = c.id ORDER BY m2.created_at DESC LIMIT 1) AS last_message_at
           FROM cases c
           JOIN users u ON u.id = c.client_id
           ORDER BY c.updated_at DESC`
        )
        .all();
      res.json({ cases: rows });
      return;
    }

    const rows = db
      .prepare(
        `SELECT c.*, u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone,
                (SELECT COUNT(*) FROM case_messages m WHERE m.case_id = c.id) AS message_count,
                (SELECT m2.created_at FROM case_messages m2 WHERE m2.case_id = c.id ORDER BY m2.created_at DESC LIMIT 1) AS last_message_at
         FROM cases c
         JOIN users u ON u.id = c.client_id
         WHERE c.client_id = ?
         ORDER BY c.updated_at DESC`
      )
      .all(user.id);
    res.json({ cases: rows });
  });

  // Create New Case / Help Request
  app.post('/api/cases', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const title = cleanString(req.body?.title, 160);
    const category = cleanString(req.body?.category, 80);
    const urgency = cleanString(req.body?.urgency, 30) || 'Priority';
    const callbackPhone = cleanString(req.body?.callbackPhone, 30) || user.phone;
    const description = cleanString(req.body?.description, 3000);
    const desiredOutcome = cleanString(req.body?.desiredOutcome, 1000);

    if (title.length < 4) {
      res.status(400).json({ error: 'Case title must be at least 4 characters.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please select a valid service category.' });
      return;
    }
    if (!ALLOWED_URGENCIES.has(urgency)) {
      res.status(400).json({ error: 'Invalid urgency level.' });
      return;
    }
    if (callbackPhone.length < 7) {
      res.status(400).json({ error: 'Please enter a valid callback phone number.' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({ error: 'Please describe your situation in at least 15 characters.' });
      return;
    }
    if (desiredOutcome.length < 5) {
      res.status(400).json({ error: 'Please specify the outcome you are seeking.' });
      return;
    }

    const id = crypto.randomUUID();
    const caseCode = generateCaseCode();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO cases (
        id, case_code, client_id, title, category, urgency, callback_phone,
        description, desired_outcome, status, team_note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', '', ?, ?)`
    ).run(
      id,
      caseCode,
      user.id,
      title,
      category,
      urgency,
      callbackPhone,
      description,
      desiredOutcome,
      now,
      now
    );

    const created = db
      .prepare(
        `SELECT c.*, u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone,
                0 AS message_count, NULL AS last_message_at
         FROM cases c
         JOIN users u ON u.id = c.client_id
         WHERE c.id = ?`
      )
      .get(id);

    res.status(201).json({ caseItem: created });
  });

  // Get Single Case + Private Chat Messages (strict ownership or admin)
  app.get('/api/cases/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const caseId = cleanString(req.params.id, 80);

    const caseRow = db
      .prepare(
        `SELECT c.*, u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone
         FROM cases c
         JOIN users u ON u.id = c.client_id
         WHERE c.id = ?`
      )
      .get(caseId) as { client_id: string } | undefined;

    if (!caseRow) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }

    if (user.role !== 'admin' && caseRow.client_id !== user.id) {
      res.status(403).json({ error: 'Access denied to this private case.' });
      return;
    }

    const messages = db
      .prepare(
        `SELECT id, case_id, sender_id, sender_role, sender_name, body, created_at
         FROM case_messages
         WHERE case_id = ?
         ORDER BY created_at ASC`
      )
      .all(caseId);

    res.json({ caseItem: caseRow, messages });
  });

  // Get Messages Only (for live chat polling)
  app.get('/api/cases/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const caseId = cleanString(req.params.id, 80);

    const caseRow = db
      .prepare('SELECT id, client_id FROM cases WHERE id = ?')
      .get(caseId) as { id: string; client_id: string } | undefined;

    if (!caseRow) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }

    if (user.role !== 'admin' && caseRow.client_id !== user.id) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const messages = db
      .prepare(
        `SELECT id, case_id, sender_id, sender_role, sender_name, body, created_at
         FROM case_messages
         WHERE case_id = ?
         ORDER BY created_at ASC`
      )
      .all(caseId);

    res.json({ messages });
  });

  // Post Private Case Chat Message
  app.post('/api/cases/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const caseId = cleanString(req.params.id, 80);
    const body = cleanString(req.body?.body, 2000);

    if (!body) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const caseRow = db
      .prepare('SELECT id, client_id FROM cases WHERE id = ?')
      .get(caseId) as { id: string; client_id: string } | undefined;

    if (!caseRow) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }

    if (user.role !== 'admin' && caseRow.client_id !== user.id) {
      res.status(403).json({ error: 'Access denied to this case thread.' });
      return;
    }

    const messageId = crypto.randomUUID();
    const now = new Date().toISOString();
    const senderName = user.role === 'admin' ? 'Deluxe Care Team' : user.fullName;

    db.prepare(
      `INSERT INTO case_messages (id, case_id, sender_id, sender_role, sender_name, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(messageId, caseId, user.id, user.role, senderName, body, now);

    db.prepare('UPDATE cases SET updated_at = ? WHERE id = ?').run(now, caseId);

    res.status(201).json({
      message: {
        id: messageId,
        case_id: caseId,
        sender_id: user.id,
        sender_role: user.role,
        sender_name: senderName,
        body,
        created_at: now,
      },
    });
  });

  // Admin: Update Case Status & Team Note
  app.patch('/api/admin/cases/:id', requireAdminDirect, (req: AuthenticatedRequest, res) => {
    const caseId = cleanString(req.params.id, 80);
    const status = cleanString(req.body?.status, 40);
    const teamNote = cleanString(req.body?.teamNote, 1000);

    if (!ALLOWED_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid case status.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM cases WHERE id = ?').get(caseId);
    if (!existing) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE cases SET status = ?, team_note = ?, updated_at = ? WHERE id = ?').run(
      status,
      teamNote,
      now,
      caseId
    );

    const updated = db
      .prepare(
        `SELECT c.*, u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone
         FROM cases c
         JOIN users u ON u.id = c.client_id
         WHERE c.id = ?`
      )
      .get(caseId);

    res.json({ caseItem: updated });
  });

  // Admin: List & Update Callback Requests
  app.get('/api/admin/callbacks', requireAdminDirect, (_req, res) => {
    const callbacks = db
      .prepare('SELECT * FROM callback_requests ORDER BY created_at DESC')
      .all();
    res.json({ callbacks });
  });

  app.patch('/api/admin/callbacks/:id', requireAdminDirect, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const status = cleanString(req.body?.status, 30);
    if (!ALLOWED_CALLBACK_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid callback status.' });
      return;
    }

    const result = db
      .prepare('UPDATE callback_requests SET status = ? WHERE id = ?')
      .run(status, id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Callback request not found.' });
      return;
    }

    res.json({ id, status });
  });

  // Admin: Change Website Access Password
  app.put('/api/admin/site-password', requireAdminDirect, (req: AuthenticatedRequest, res) => {
    if (getEnvGatePassword()) {
      res.status(400).json({
        error:
          'Site password is currently managed by the SITE_GATE_PASSWORD environment secret. Clear that secret to manage it from this panel.',
      });
      return;
    }

    const currentAdminPassword =
      typeof req.body?.currentAdminPassword === 'string' ? req.body.currentAdminPassword : '';
    const newSitePassword =
      typeof req.body?.newSitePassword === 'string' ? req.body.newSitePassword : '';

    if (newSitePassword.length < 4 || newSitePassword.length > 128) {
      res.status(400).json({ error: 'New site password must be between 4 and 128 characters.' });
      return;
    }

    const adminRow = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;

    const envAdmin = getEnvAdminPasscode();
    const adminVerified = envAdmin
      ? verifyPlaintextTimingSafe(currentAdminPassword, envAdmin)
      : adminRow
        ? verifyPassword(currentAdminPassword, adminRow.password_hash)
        : false;

    if (!adminVerified) {
      res.status(401).json({ error: 'Current admin password is incorrect.' });
      return;
    }

    const currentVersion = Number.parseInt(getSetting('gate_version') ?? '1', 10) || 1;
    const nextVersion = String(currentVersion + 1);
    setSetting('site_password_hash', hashPassword(newSitePassword));
    setSetting('gate_version', nextVersion);

    res.json({
      message: 'Website access password updated. Previous visitor sessions will require the new password.',
      gateToken: issueGateToken(),
    });
  });

  // Admin: Update Admin Password
  app.put('/api/admin/admin-password', requireAdminDirect, (req: AuthenticatedRequest, res) => {
    if (getEnvAdminPasscode()) {
      res.status(400).json({
        error:
          'Admin password is currently managed by the ADMIN_PASSCODE environment secret.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New admin password must be between 8 and 128 characters.' });
      return;
    }

    const adminRow = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;

    if (!adminRow || !verifyPassword(currentPassword, adminRow.password_hash)) {
      res.status(401).json({ error: 'Current admin password is incorrect.' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      req.user!.id
    );

    res.json({ message: 'Admin password updated successfully.' });
  });

  // Admin: Update Support Hotline Details
  app.put('/api/admin/hotline', requireAdminDirect, (req, res) => {
    const hotlinePhone = cleanString(req.body?.hotlinePhone, 40);
    const hotlineHours = cleanString(req.body?.hotlineHours, 80);
    const supportEmail = cleanString(req.body?.supportEmail, 160).toLowerCase();

    if (hotlinePhone.length < 7) {
      res.status(400).json({ error: 'Please provide a valid hotline phone number.' });
      return;
    }
    if (hotlineHours.length < 4) {
      res.status(400).json({ error: 'Please provide support hours.' });
      return;
    }
    if (!isValidEmail(supportEmail)) {
      res.status(400).json({ error: 'Please provide a valid support email.' });
      return;
    }

    setSetting('hotline_phone', hotlinePhone);
    setSetting('hotline_hours', hotlineHours);
    setSetting('support_email', supportEmail);

    res.json({ hotlinePhone, hotlineHours, supportEmail });
  });

  // Vite or Static Frontend Serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  const port = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`DELUXE CARE server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
