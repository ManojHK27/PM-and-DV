import { isValidHttpsUrl, parseDeadlineAndHours } from "@/lib/time-allocation";

const STORAGE_KEY = "dp_static_db_v1";

const INITIAL_DEVELOPERS = [
  "Marcus Vance",
  "Sarah Chen",
  "Elena Rostova",
  "Alex Rivera",
];

interface StoredProject {
  id: string;
  name: string;
  key: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredSprint {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredTask {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: "FEATURE" | "BUG" | "TECH_DEBT";
  status: "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
  priority: string;
  storyPoints: number;
  isBlocked: boolean;
  assignee: string | null;
  assignedAt: string;
  dueDate: string | null;
  allocatedHours: number | null;
  gitRepoLink: string | null;
  demoLink: string | null;
  submittedAt: string | null;
  isVerified: boolean;
  progressNotes: string | null;
  managerReview: string | null;
  projectId: string;
  sprintId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StoredDeveloperAccount {
  id: string;
  username: string;
  password: string;
  recoveryHint: string | null;
  updatedAt: string;
  createdAt: string;
}

interface StaticDbState {
  projects: StoredProject[];
  sprints: StoredSprint[];
  tasks: StoredTask[];
  accounts: StoredDeveloperAccount[];
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeNameForMatch(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function verifyDeveloperPassword(
  accountUsername: string,
  storedPassword: string,
  submittedPassword: string
): boolean {
  const trimmedPass = submittedPassword.trim();
  if (!trimmedPass) return false;
  if (trimmedPass === storedPassword) return true;

  const normalizedFullUser = normalizeNameForMatch(accountUsername);
  const firstNameLower = normalizedFullUser.split(" ")[0];
  const suffix = "@DevPulse";

  const storedUsesDefault =
    storedPassword === `${firstNameLower}${suffix}` ||
    storedPassword === `${normalizedFullUser}${suffix}` ||
    (storedPassword.endsWith(suffix) &&
      (normalizeNameForMatch(storedPassword.slice(0, -suffix.length)) === normalizedFullUser ||
        normalizeNameForMatch(storedPassword.slice(0, -suffix.length)) === firstNameLower));

  if (!storedUsesDefault || !trimmedPass.endsWith(suffix)) {
    return false;
  }

  const submittedPrefix = normalizeNameForMatch(trimmedPass.slice(0, -suffix.length));
  return submittedPrefix === normalizedFullUser || submittedPrefix === firstNameLower;
}

function createInitialDb(): StaticDbState {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const projectId = "proj_devpulse_workspace";

  const projects: StoredProject[] = [
    {
      id: projectId,
      name: "DevPulse",
      key: "DEV",
      description: "Default workspace container for project delivery phases.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const sprints: StoredSprint[] = [
    {
      id: "phase_1_core_setup",
      name: "Phase 1 - Core Setup",
      status: "COMPLETED",
      startDate: new Date(now - 28 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString(),
      projectId,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "phase_2_security_features",
      name: "Phase 2 - Security & Features",
      status: "COMPLETED",
      startDate: new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
      projectId,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "phase_3_testing_deployment",
      name: "Phase 3 - Testing & Deployment",
      status: "ACTIVE",
      startDate: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now + 12 * 24 * 60 * 60 * 1000).toISOString(),
      projectId,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const accounts: StoredDeveloperAccount[] = INITIAL_DEVELOPERS.map((username) => ({
    id: makeId("dev"),
    username,
    password: `${username.trim().split(/\s+/)[0].toLowerCase()}@DevPulse`,
    recoveryHint: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  return {
    projects,
    sprints,
    tasks: [],
    accounts,
  };
}

let memoryFallbackDb: StaticDbState | null = null;

function readDb(): StaticDbState {
  if (typeof window === "undefined") {
    return createInitialDb();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StaticDbState;
      if (
        parsed &&
        Array.isArray(parsed.projects) &&
        Array.isArray(parsed.sprints) &&
        Array.isArray(parsed.tasks) &&
        Array.isArray(parsed.accounts)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fall back to memory/initial state
  }

  if (!memoryFallbackDb) {
    memoryFallbackDb = createInitialDb();
  }
  writeDb(memoryFallbackDb);
  return memoryFallbackDb;
}

function writeDb(db: StaticDbState): void {
  memoryFallbackDb = db;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota errors
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function enrichTask(db: StaticDbState, task: StoredTask) {
  const project = db.projects.find((p) => p.id === task.projectId) ?? null;
  const sprint = task.sprintId ? db.sprints.find((s) => s.id === task.sprintId) ?? null : null;
  return {
    ...task,
    project,
    sprint,
  };
}

function generateUniqueProjectKey(db: StaticDbState, projectName: string): string {
  const words = projectName
    .trim()
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .split(/[\s-_]+/)
    .filter(Boolean);

  let baseKey = "";
  if (words.length >= 2) {
    baseKey = words
      .slice(0, 4)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  } else if (words.length === 1) {
    baseKey = words[0].slice(0, 3).toUpperCase();
  }

  if (baseKey.length < 2) {
    baseKey = (baseKey + "PRJ").slice(0, 3);
  }

  let candidate = baseKey;
  let suffix = 2;
  while (db.projects.some((p) => p.key.toUpperCase() === candidate.toUpperCase())) {
    candidate = `${baseKey}${suffix}`;
    suffix++;
  }
  return candidate;
}

function resolveOrCreateProject(
  db: StaticDbState,
  options: { projectId?: unknown; projectName?: unknown; fallbackToDefault?: boolean }
): StoredProject | null {
  const rawId = typeof options.projectId === "string" ? options.projectId.trim() : "";
  const rawName = typeof options.projectName === "string" ? options.projectName.trim() : "";

  if (rawId) {
    const foundById = db.projects.find((p) => p.id === rawId);
    if (foundById) return foundById;
  }

  if (rawName) {
    const existingByName = db.projects.find(
      (p) => p.name.trim().toLowerCase() === rawName.toLowerCase()
    );
    if (existingByName) return existingByName;

    const nowIso = new Date().toISOString();
    const created: StoredProject = {
      id: makeId("proj"),
      name: rawName,
      key: generateUniqueProjectKey(db, rawName),
      description: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.projects.push(created);
    return created;
  }

  if (options.fallbackToDefault) {
    return db.projects[0] ?? null;
  }

  return null;
}

function ensureDeveloperAccount(db: StaticDbState, assigneeName: string): StoredDeveloperAccount | null {
  const trimmed = assigneeName.trim();
  if (!trimmed) return null;

  const targetNorm = normalizeNameForMatch(trimmed);
  const existing = db.accounts.find((acc) => normalizeNameForMatch(acc.username) === targetNorm);
  if (existing) return existing;

  const nowIso = new Date().toISOString();
  const firstNameLower = trimmed.split(/\s+/)[0].toLowerCase();
  const newAccount: StoredDeveloperAccount = {
    id: makeId("dev"),
    username: trimmed,
    password: `${firstNameLower}@DevPulse`,
    recoveryHint: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.accounts.push(newAccount);
  return newAccount;
}

function findOrCreateDeveloperAccount(
  db: StaticDbState,
  usernameInput: string
): StoredDeveloperAccount | null {
  const trimmed = usernameInput.trim();
  if (!trimmed) return null;

  const targetNorm = normalizeNameForMatch(trimmed);
  const existing = db.accounts.find((acc) => normalizeNameForMatch(acc.username) === targetNorm);
  if (existing) return existing;

  const matchingTask = db.tasks.find(
    (t) => t.assignee && normalizeNameForMatch(t.assignee) === targetNorm
  );
  let targetUsername = matchingTask?.assignee?.trim();

  if (!targetUsername) {
    const matchingInitial = INITIAL_DEVELOPERS.find(
      (dev) => normalizeNameForMatch(dev) === targetNorm
    );
    if (matchingInitial) {
      targetUsername = matchingInitial;
    }
  }

  if (!targetUsername) return null;
  return ensureDeveloperAccount(db, targetUsername);
}

function getHeaderRole(init?: RequestInit): string | undefined {
  if (!init?.headers) return undefined;
  const h = init.headers;
  if (h instanceof Headers) {
    return h.get("x-devpulse-role")?.trim().toUpperCase() || undefined;
  }
  if (Array.isArray(h)) {
    const found = h.find(([k]) => k.toLowerCase() === "x-devpulse-role");
    return found?.[1]?.trim().toUpperCase() || undefined;
  }
  for (const [k, v] of Object.entries(h)) {
    if (k.toLowerCase() === "x-devpulse-role" && typeof v === "string") {
      return v.trim().toUpperCase() || undefined;
    }
  }
  return undefined;
}

function parseJsonBody(init?: RequestInit): Record<string, any> {
  if (!init?.body || typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body) ?? {};
  } catch {
    return {};
  }
}

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method || "GET").toUpperCase();
  const url = new URL(input, "http://devpulse.local");
  const pathname = url.pathname;
  const requestRole = getHeaderRole(init);
  const db = readDb();

  // /api/auth/logout
  if (pathname === "/api/auth/logout" && method === "POST") {
    return jsonResponse({ success: true });
  }

  // /api/projects
  if (pathname === "/api/projects") {
    if (method === "GET") {
      const sorted = [...db.projects]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          ...p,
          _count: { tasks: db.tasks.filter((t) => t.projectId === p.id).length },
        }));
      return jsonResponse(sorted);
    }

    if (method === "POST") {
      const body = parseJsonBody(init);
      const effectiveRole =
        requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);
      if (effectiveRole !== undefined && effectiveRole !== "MANAGER" && effectiveRole !== "PROJECT_MANAGER") {
        return jsonResponse(
          { error: "Governance Policy: Only the Project Manager can create projects." },
          400
        );
      }
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) {
        return jsonResponse({ error: "Project name is required." }, 400);
      }
      const project = resolveOrCreateProject(db, { projectName: name });
      writeDb(db);
      return jsonResponse(project, 201);
    }
  }

  // /api/sprints
  if (pathname === "/api/sprints" && method === "GET") {
    const sorted = [...db.sprints]
      .sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""))
      .map((s) => ({
        ...s,
        tasks: db.tasks.filter((t) => t.sprintId === s.id),
      }));
    return jsonResponse(sorted);
  }

  // /api/backlog
  if (pathname === "/api/backlog") {
    if (requestRole === "DEVELOPER") {
      return jsonResponse(
        {
          error:
            method === "POST"
              ? "Access Denied: Only Project Managers can promote queued items into the pipeline."
              : "Access Denied: Project Queue is accessible exclusively to Project Managers.",
        },
        403
      );
    }

    if (method === "GET") {
      const backlogTasks = db.tasks
        .filter((t) => t.status === "BACKLOG" || t.sprintId === null)
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((t) => enrichTask(db, t));
      return jsonResponse(backlogTasks);
    }

    if (method === "POST") {
      const body = parseJsonBody(init);
      const { taskId, sprintId } = body;
      if (!taskId || !sprintId) {
        return jsonResponse({ error: "taskId and sprintId are required." }, 400);
      }
      const idx = db.tasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        return jsonResponse({ error: "Task not found" }, 404);
      }
      db.tasks[idx] = {
        ...db.tasks[idx],
        sprintId,
        status: "TODO",
        updatedAt: new Date().toISOString(),
      };
      writeDb(db);
      return jsonResponse(enrichTask(db, db.tasks[idx]));
    }
  }

  // /api/auth/developer
  if (pathname === "/api/auth/developer") {
    if (method === "GET") {
      const username = url.searchParams.get("username")?.trim();
      if (username) {
        const account = findOrCreateDeveloperAccount(db, username);
        writeDb(db);
        if (!account) {
          return jsonResponse({ error: "Account not found." }, 404);
        }
        return jsonResponse({
          username: account.username,
          hasRecoveryHint: Boolean(account.recoveryHint),
          updatedAt: account.updatedAt,
        });
      }

      const taskAssignees = db.tasks
        .map((t) => t.assignee?.trim())
        .filter((name): name is string => Boolean(name && name.length > 0));
      const fullRoster = Array.from(new Set([...INITIAL_DEVELOPERS, ...taskAssignees]));
      for (const name of fullRoster) {
        ensureDeveloperAccount(db, name);
      }
      writeDb(db);

      const enriched = [...db.accounts]
        .sort((a, b) => a.username.localeCompare(b.username))
        .map((acc) => ({
          id: acc.id,
          username: acc.username,
          hasRecoveryHint: Boolean(acc.recoveryHint),
          updatedAt: acc.updatedAt,
          createdAt: acc.createdAt,
        }));
      return jsonResponse(enriched);
    }

    if (method === "POST") {
      const body = parseJsonBody(init);
      const trimmedUser = typeof body.username === "string" ? body.username.trim() : "";
      const trimmedPass = typeof body.password === "string" ? body.password.trim() : "";
      if (!trimmedUser || !trimmedPass) {
        return jsonResponse({ error: "Username and password are required." }, 400);
      }

      const account = findOrCreateDeveloperAccount(db, trimmedUser);
      writeDb(db);
      if (!account) {
        return jsonResponse(
          {
            error: `Developer "${trimmedUser}" has no assigned tasks yet or is not in the team roster. Ask your Project Manager to assign a task to you first.`,
          },
          404
        );
      }

      if (!verifyDeveloperPassword(account.username, account.password, trimmedPass)) {
        return jsonResponse(
          {
            error:
              "Incorrect password. Password must follow the format: <yourname>@DevPulse or your updated password.",
          },
          401
        );
      }

      return jsonResponse({
        success: true,
        username: account.username,
        hasRecoveryHint: Boolean(account.recoveryHint),
      });
    }

    if (method === "PATCH") {
      const body = parseJsonBody(init);
      const trimmedUser = typeof body.username === "string" ? body.username.trim() : "";
      const trimmedCurr = typeof body.currentPassword === "string" ? body.currentPassword.trim() : "";
      const trimmedNew = typeof body.newPassword === "string" ? body.newPassword.trim() : "";
      if (!trimmedUser || !trimmedCurr || !trimmedNew) {
        return jsonResponse(
          { error: "Username, current password, and new password are required." },
          400
        );
      }

      const account = findOrCreateDeveloperAccount(db, trimmedUser);
      if (!account) {
        return jsonResponse({ error: "Developer account not found." }, 404);
      }
      if (!verifyDeveloperPassword(account.username, account.password, trimmedCurr)) {
        return jsonResponse({ error: "Current password does not match." }, 401);
      }
      if (trimmedNew.length < 4) {
        return jsonResponse({ error: "New password must be at least 4 characters long." }, 400);
      }

      account.password = trimmedNew;
      if (typeof body.recoveryHint === "string") {
        account.recoveryHint = body.recoveryHint.trim() || null;
      }
      account.updatedAt = new Date().toISOString();
      writeDb(db);

      return jsonResponse({
        success: true,
        message: "Password updated successfully.",
        username: account.username,
        hasRecoveryHint: Boolean(account.recoveryHint),
      });
    }

    if (method === "PUT") {
      const body = parseJsonBody(init);
      const trimmedUser = typeof body.username === "string" ? body.username.trim() : "";
      if (!trimmedUser) {
        return jsonResponse({ error: "Username is required." }, 400);
      }

      const account = findOrCreateDeveloperAccount(db, trimmedUser);
      if (!account) {
        return jsonResponse(
          { error: `Developer "${trimmedUser}" account not found in the system.` },
          404
        );
      }

      const firstNameLower = account.username.trim().split(/\s+/)[0].toLowerCase();

      if (body.action === "ADMIN_RESET") {
        const defaultPassword = `${firstNameLower}@DevPulse`;
        account.password = defaultPassword;
        account.recoveryHint = null;
        account.updatedAt = new Date().toISOString();
        writeDb(db);
        return jsonResponse({
          success: true,
          message: `Credentials for ${account.username} have been reset to default password: ${defaultPassword}`,
          username: account.username,
          defaultPassword,
        });
      }

      if (body.action === "SELF_RESET" || !body.action) {
        const trimmedVerification =
          typeof body.verification === "string" ? body.verification.trim() : "";
        const trimmedNewPass =
          typeof body.newPassword === "string" ? body.newPassword.trim() : "";

        if (!trimmedVerification) {
          return jsonResponse(
            { error: "Please enter your Recovery Hint or an assigned Task Code for verification." },
            400
          );
        }
        if (!trimmedNewPass || trimmedNewPass.length < 4) {
          return jsonResponse({ error: "New password must be at least 4 characters long." }, 400);
        }

        let isVerified = Boolean(
          account.recoveryHint &&
            account.recoveryHint.trim().toLowerCase() === trimmedVerification.toLowerCase()
        );

        if (!isVerified) {
          const targetAccountLower = account.username.trim().toLowerCase();
          const verificationUpper = trimmedVerification.toUpperCase();
          isVerified = db.tasks.some(
            (t) =>
              t.assignee &&
              t.assignee.trim().toLowerCase() === targetAccountLower &&
              t.code.trim().toUpperCase() === verificationUpper
          );
        }

        if (!isVerified) {
          return jsonResponse(
            {
              error:
                "Verification failed. The entered code does not match your saved Recovery Hint or any Task Code assigned to you.",
            },
            400
          );
        }

        account.password = trimmedNewPass;
        account.updatedAt = new Date().toISOString();
        writeDb(db);
        return jsonResponse({
          success: true,
          message: `Password reset successfully for ${account.username}. You can now log in with your new password.`,
          username: account.username,
        });
      }

      return jsonResponse({ error: "Invalid action." }, 400);
    }
  }

  // /api/tasks
  if (pathname === "/api/tasks") {
    if (method === "GET") {
      const sprintId = url.searchParams.get("sprintId");
      const status = url.searchParams.get("status");
      const scope = url.searchParams.get("scope");

      if (
        requestRole === "DEVELOPER" &&
        (status?.toUpperCase() === "BACKLOG" || scope?.toLowerCase() === "backlog")
      ) {
        return jsonResponse(
          { error: "Access Denied: Project Queue data is restricted to Project Managers." },
          403
        );
      }

      let filtered = [...db.tasks];
      if (sprintId) {
        filtered = filtered.filter((t) =>
          sprintId === "null" ? t.sprintId === null : t.sprintId === sprintId
        );
      }
      if (status) {
        filtered = filtered.filter((t) => t.status === status);
      } else if (requestRole === "DEVELOPER") {
        filtered = filtered.filter((t) => t.status !== "BACKLOG");
      }

      filtered.sort((a, b) => a.code.localeCompare(b.code));
      return jsonResponse(filtered.map((t) => enrichTask(db, t)));
    }

    if (method === "POST") {
      const body = parseJsonBody(init);
      const effectiveRole =
        requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

      if (
        effectiveRole !== undefined &&
        effectiveRole !== "MANAGER" &&
        effectiveRole !== "PROJECT_MANAGER"
      ) {
        return jsonResponse(
          {
            error:
              "Governance Policy: Only the Project Manager can create assignments and set fixed deadlines.",
          },
          400
        );
      }

      const hasExplicitProjectField =
        body.projectId !== undefined || body.projectName !== undefined;
      const resolvedProject = resolveOrCreateProject(db, {
        projectId: body.projectId,
        projectName: body.projectName,
        fallbackToDefault: !hasExplicitProjectField,
      });

      if (!resolvedProject) {
        return jsonResponse(
          { error: "A valid Project selection or Project Name is required." },
          400
        );
      }

      const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
      const resolvedTitle = rawTitle || resolvedProject.name;
      const projectId = resolvedProject.id;
      const projectKey = resolvedProject.key;

      let code = typeof body.code === "string" ? body.code.trim() : "";
      if (!code) {
        let candidateNumber = 101 + db.tasks.length;
        while (db.tasks.some((t) => t.code === `${projectKey}-${candidateNumber}`)) {
          candidateNumber++;
        }
        code = `${projectKey}-${candidateNumber}`;
      }

      const assigneeName =
        typeof body.assignee === "string" && body.assignee.trim().length > 0
          ? body.assignee.trim()
          : null;

      if (body.assignedAt === null || body.assignedAt === "") {
        return jsonResponse({ error: "Assigning Date (assignedAt) cannot be empty." }, 400);
      }

      const defaultAssignedAt = new Date();
      const parsedTime = parseDeadlineAndHours(body.dueDate, body.allocatedHours, {
        requireFutureDueDate: true,
        rawAssignedAt: body.assignedAt,
        fallbackAssignedAt: defaultAssignedAt,
      });

      if (parsedTime.error) {
        return jsonResponse({ error: parsedTime.error }, 400);
      }

      const effectiveAssignedAt = parsedTime.assignedAt ?? defaultAssignedAt;
      if (!parsedTime.dueDate) {
        return jsonResponse(
          { error: "A Fixed Deadline (dueDate) strictly after Assigning Date is required." },
          400
        );
      }
      if (parsedTime.dueDate.getTime() <= effectiveAssignedAt.getTime()) {
        return jsonResponse(
          { error: "Deadline Date (dueDate) must be strictly after Assigning Date (assignedAt)." },
          400
        );
      }
      if (
        parsedTime.hasAllocatedHoursField &&
        (parsedTime.allocatedHours === null || parsedTime.allocatedHours <= 0)
      ) {
        return jsonResponse(
          { error: "Allocated Hours must be a positive whole number (> 0)." },
          400
        );
      }

      const effectiveAllocatedHours =
        parsedTime.allocatedHours ??
        Math.max(
          1,
          Math.round((parsedTime.dueDate.getTime() - effectiveAssignedAt.getTime()) / (1000 * 60 * 60))
        );

      const status = (body.status || "TODO") as StoredTask["status"];
      const gitRepoLink =
        typeof body.gitRepoLink === "string" ? body.gitRepoLink.trim() || null : null;
      const demoLink =
        typeof body.demoLink === "string" ? body.demoLink.trim() || null : null;
      let submittedAt: string | null = null;

      if (status === "DONE" || status === "IN_REVIEW") {
        if (!isValidHttpsUrl(gitRepoLink) || !isValidHttpsUrl(demoLink)) {
          return jsonResponse(
            { error: "GitHub Repository link and Live Demo link are mandatory" },
            400
          );
        }
        submittedAt = new Date().toISOString();
      }

      if (assigneeName) {
        ensureDeveloperAccount(db, assigneeName);
      }

      const allowedTypes = ["FEATURE", "BUG", "TECH_DEBT"] as const;
      const rawIssueType =
        typeof (body.issueType ?? body.type) === "string"
          ? String(body.issueType ?? body.type).trim().toUpperCase()
          : "FEATURE";
      const resolvedType = (allowedTypes as readonly string[]).includes(rawIssueType)
        ? (rawIssueType as StoredTask["type"])
        : "FEATURE";

      const nowIso = new Date().toISOString();
      const newTask: StoredTask = {
        id: makeId("task"),
        code,
        title: resolvedTitle,
        description: body.description?.trim() || null,
        type: resolvedType,
        status,
        priority: body.priority || "MEDIUM",
        storyPoints: Math.max(0, parseInt(body.storyPoints, 10) || 0),
        isBlocked: Boolean(body.isBlocked),
        assignee: assigneeName,
        assignedAt: effectiveAssignedAt.toISOString(),
        dueDate: parsedTime.dueDate.toISOString(),
        allocatedHours: effectiveAllocatedHours,
        gitRepoLink,
        demoLink,
        submittedAt,
        isVerified: false,
        progressNotes: body.progressNotes?.trim() || null,
        managerReview: null,
        projectId,
        sprintId: body.sprintId || null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.tasks.push(newTask);
      writeDb(db);
      return jsonResponse(enrichTask(db, newTask), 201);
    }
  }

  // /api/tasks/[id]/verify
  const verifyMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/verify$/);
  if (verifyMatch && method === "POST") {
    const id = decodeURIComponent(verifyMatch[1]);
    const body = parseJsonBody(init);
    const effectiveRole =
      requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

    if (effectiveRole === "DEVELOPER") {
      return jsonResponse(
        { error: "Governance Policy: Only the Project Manager can verify or reject task submissions." },
        403
      );
    }

    const idx = db.tasks.findIndex((t) => t.id === id);
    if (idx === -1) {
      return jsonResponse({ error: "Task not found" }, 404);
    }

    const action = typeof body.action === "string" ? body.action.trim().toUpperCase() : "";
    const existing = db.tasks[idx];

    if (action === "APPROVE") {
      if (existing.status !== "DONE") {
        return jsonResponse(
          { error: "Task must be in DONE status with proof of work before verification." },
          400
        );
      }
      db.tasks[idx] = {
        ...existing,
        isVerified: true,
        ...(typeof body.managerReview === "string" && body.managerReview.trim().length > 0
          ? { managerReview: body.managerReview.trim() }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      writeDb(db);
      return jsonResponse(enrichTask(db, db.tasks[idx]));
    }

    if (action === "REJECT") {
      db.tasks[idx] = {
        ...existing,
        status: "IN_PROGRESS",
        isVerified: false,
        ...(typeof body.managerReview === "string"
          ? { managerReview: body.managerReview.trim() || null }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      writeDb(db);
      return jsonResponse(enrichTask(db, db.tasks[idx]));
    }

    return jsonResponse(
      { error: "Invalid verification action. Must be APPROVE or REJECT." },
      400
    );
  }

  // /api/tasks/[id]
  const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskMatch) {
    const id = decodeURIComponent(taskMatch[1]);
    const idx = db.tasks.findIndex((t) => t.id === id);

    if (method === "DELETE") {
      if (requestRole === "DEVELOPER") {
        return jsonResponse(
          { error: "Governance Policy: Only the Project Manager can delete tasks." },
          403
        );
      }
      if (idx === -1) {
        return jsonResponse({ error: "Task not found" }, 404);
      }
      db.tasks.splice(idx, 1);
      writeDb(db);
      return jsonResponse({ success: true, id });
    }

    if (method === "PATCH") {
      if (idx === -1) {
        return jsonResponse({ error: "Task not found" }, 404);
      }
      const existingTask = db.tasks[idx];
      const body = parseJsonBody(init);
      const effectiveRole =
        requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

      const isManagerCaller =
        effectiveRole === undefined ||
        effectiveRole === "PROJECT_MANAGER" ||
        effectiveRole === "MANAGER";

      if (!isManagerCaller) {
        if (
          body.assignedAt !== undefined ||
          body.dueDate !== undefined ||
          body.allocatedHours !== undefined
        ) {
          return jsonResponse(
            {
              error:
                "Governance Policy: Only the Project Manager can set or modify assigning dates, fixed deadlines, or allocated hours.",
            },
            400
          );
        }
        if (
          body.assignee !== undefined ||
          body.assigneeId !== undefined ||
          body.projectId !== undefined ||
          body.projectName !== undefined ||
          body.description !== undefined ||
          body.managerReview !== undefined ||
          body.isVerified !== undefined ||
          body.verificationAction !== undefined ||
          body.sprintId !== undefined ||
          body.status === "BACKLOG" ||
          existingTask.status === "BACKLOG"
        ) {
          return jsonResponse(
            {
              error:
                "Governance Policy: Only the Project Manager can modify assignment, project, requirements, queue promotion, or verification status.",
            },
            403
          );
        }
      }

      const next: StoredTask = { ...existingTask };
      if (body.title !== undefined) next.title = String(body.title).trim();
      if (body.description !== undefined) next.description = body.description?.trim() || null;
      if (body.type !== undefined || body.issueType !== undefined) {
        const allowedTypes = ["FEATURE", "BUG", "TECH_DEBT"];
        const rawType = String(body.issueType ?? body.type ?? "FEATURE").trim().toUpperCase();
        if (allowedTypes.includes(rawType)) {
          next.type = rawType as StoredTask["type"];
        }
      }
      if (body.priority !== undefined) next.priority = body.priority;
      if (body.storyPoints !== undefined) {
        next.storyPoints = Math.max(0, parseInt(body.storyPoints, 10) || 0);
      }
      if (body.isBlocked !== undefined) next.isBlocked = Boolean(body.isBlocked);

      if (body.projectId !== undefined || body.projectName !== undefined) {
        const resolvedProject = resolveOrCreateProject(db, {
          projectId: body.projectId,
          projectName: body.projectName,
          fallbackToDefault: false,
        });
        if (!resolvedProject) {
          return jsonResponse(
            { error: "A valid Project selection or Project Name is required." },
            400
          );
        }
        next.projectId = resolvedProject.id;
      }

      const hasAssigneeUpdate = body.assignee !== undefined || body.assigneeId !== undefined;
      const rawAssigneeInput = body.assignee !== undefined ? body.assignee : body.assigneeId;
      let nextAssignee = existingTask.assignee;
      if (hasAssigneeUpdate) {
        const trimmedAssignee =
          typeof rawAssigneeInput === "string" ? rawAssigneeInput.trim() : "";
        const assigneeName =
          trimmedAssignee.length > 0 && trimmedAssignee.toLowerCase() !== "unassigned"
            ? trimmedAssignee
            : null;
        next.assignee = assigneeName;
        nextAssignee = assigneeName;
        if (assigneeName) {
          ensureDeveloperAccount(db, assigneeName);
        }
      }

      if (body.assignedAt !== undefined && (body.assignedAt === null || body.assignedAt === "")) {
        return jsonResponse({ error: "Assigning Date (assignedAt) cannot be empty." }, 400);
      }
      if (body.dueDate !== undefined && (body.dueDate === null || body.dueDate === "")) {
        return jsonResponse(
          { error: "Fixed Deadline (dueDate) is required and cannot be empty." },
          400
        );
      }
      if (
        body.allocatedHours !== undefined &&
        (body.allocatedHours === null ||
          body.allocatedHours === "" ||
          Number(body.allocatedHours) <= 0)
      ) {
        return jsonResponse(
          { error: "Allocated Hours (> 0) is required and cannot be empty." },
          400
        );
      }

      const autoAssignmentTimestamp =
        body.assignedAt === undefined && hasAssigneeUpdate && nextAssignee ? new Date() : null;
      const fallbackAssignedAt =
        autoAssignmentTimestamp ??
        new Date(existingTask.assignedAt || existingTask.createdAt || Date.now());

      const parsedTime = parseDeadlineAndHours(body.dueDate, body.allocatedHours, {
        requireFutureDueDate: false,
        rawAssignedAt: body.assignedAt,
        fallbackAssignedAt,
      });
      if (parsedTime.error) {
        return jsonResponse({ error: parsedTime.error }, 400);
      }

      const effectiveAssignedAt =
        parsedTime.assignedAt ??
        autoAssignmentTimestamp ??
        new Date(existingTask.assignedAt || existingTask.createdAt || Date.now());

      if (parsedTime.hasAssignedAtField && parsedTime.assignedAt) {
        next.assignedAt = parsedTime.assignedAt.toISOString();
      } else if (autoAssignmentTimestamp) {
        next.assignedAt = autoAssignmentTimestamp.toISOString();
      }

      if (parsedTime.hasDueDateField) {
        next.dueDate = parsedTime.dueDate ? parsedTime.dueDate.toISOString() : null;
      }
      if (parsedTime.hasAllocatedHoursField) {
        next.allocatedHours = parsedTime.allocatedHours;
      }

      const effectiveDueDate = parsedTime.hasDueDateField
        ? parsedTime.dueDate
        : existingTask.dueDate
        ? new Date(existingTask.dueDate)
        : null;

      if (
        effectiveDueDate &&
        (parsedTime.hasDueDateField || parsedTime.hasAssignedAtField || Boolean(autoAssignmentTimestamp)) &&
        effectiveDueDate.getTime() <= effectiveAssignedAt.getTime()
      ) {
        return jsonResponse(
          { error: "Deadline Date (dueDate) must be strictly after Assigning Date (assignedAt)." },
          400
        );
      }

      const effectiveAllocatedHours = parsedTime.hasAllocatedHoursField
        ? parsedTime.allocatedHours
        : existingTask.allocatedHours;

      if (
        hasAssigneeUpdate &&
        nextAssignee &&
        (!effectiveDueDate ||
          Number.isNaN(effectiveDueDate.getTime()) ||
          effectiveDueDate.getTime() <= effectiveAssignedAt.getTime() ||
          !effectiveAllocatedHours ||
          effectiveAllocatedHours <= 0)
      ) {
        return jsonResponse(
          {
            error:
              "A valid Deadline Date strictly after Assigning Date and positive Allocated Hours (> 0) are required when assigning a task to a developer.",
          },
          400
        );
      }

      if (body.gitRepoLink !== undefined) {
        const trimmedGit = typeof body.gitRepoLink === "string" ? body.gitRepoLink.trim() : "";
        if (trimmedGit && !isValidHttpsUrl(trimmedGit)) {
          return jsonResponse(
            {
              error:
                "GitHub Repository link must be a valid https:// URL (e.g. https://github.com/...).",
            },
            400
          );
        }
        next.gitRepoLink = trimmedGit || null;
      }

      if (body.demoLink !== undefined) {
        const trimmedDemo = typeof body.demoLink === "string" ? body.demoLink.trim() : "";
        if (trimmedDemo && !isValidHttpsUrl(trimmedDemo)) {
          return jsonResponse(
            {
              error:
                "Live Demo link must be a valid https:// URL (e.g. https://...vercel.app).",
            },
            400
          );
        }
        next.demoLink = trimmedDemo || null;
      }

      if (body.status !== undefined) {
        if (body.status === "DONE" || body.status === "IN_REVIEW") {
          const effectiveGit =
            body.gitRepoLink !== undefined ? next.gitRepoLink : existingTask.gitRepoLink;
          const effectiveDemo =
            body.demoLink !== undefined ? next.demoLink : existingTask.demoLink;
          if (!isValidHttpsUrl(effectiveGit) || !isValidHttpsUrl(effectiveDemo)) {
            return jsonResponse(
              { error: "GitHub Repository link and Live Demo link are mandatory" },
              400
            );
          }
          next.status = body.status;
          if (
            existingTask.status !== body.status ||
            !existingTask.submittedAt ||
            body.gitRepoLink ||
            body.demoLink
          ) {
            next.submittedAt = new Date().toISOString();
            next.isVerified = false;
          }
        } else {
          next.status = body.status;
          if (existingTask.status === "DONE") {
            next.isVerified = false;
          }
        }
      }

      if (body.verificationAction === "APPROVE") {
        if (existingTask.status !== "DONE" && next.status !== "DONE") {
          return jsonResponse({ error: "Only tasks in DONE status can be verified." }, 400);
        }
        next.isVerified = true;
      } else if (body.verificationAction === "REJECT") {
        next.status = "IN_PROGRESS";
        next.isVerified = false;
      } else if (body.isVerified !== undefined) {
        next.isVerified = Boolean(body.isVerified);
      }

      if (body.progressNotes !== undefined) {
        next.progressNotes = body.progressNotes === null ? null : String(body.progressNotes);
      }
      if (body.managerReview !== undefined) {
        next.managerReview = body.managerReview === null ? null : String(body.managerReview);
      }
      if (body.sprintId !== undefined) {
        next.sprintId = body.sprintId === "" || body.sprintId === null ? null : body.sprintId;
      }

      next.updatedAt = new Date().toISOString();
      db.tasks[idx] = next;
      writeDb(db);
      return jsonResponse(enrichTask(db, next));
    }
  }

  return jsonResponse({ error: "Not found" }, 404);
}
