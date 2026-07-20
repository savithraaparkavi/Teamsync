import fs from 'fs';
import path from 'path';
import bcryptjs from 'bcryptjs';
import { 
  User, UserRole, Project, ProjectMember, ColumnId, Task, Subtask, Comment, 
  Notification, ActivityLog, ContributionStats, DeadlineRisk 
} from '../src/types';

// Let's store the DB in the root folder as db.json
const DB_FILE = path.join(process.cwd(), 'db.json');

interface DBStructure {
  users: (User & { passwordHash: string })[];
  projects: Project[];
  projectMembers: ProjectMember[];
  tasks: Task[];
  subtasks: Subtask[];
  comments: Comment[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
}

const DEFAULT_DB: DBStructure = {
  users: [],
  projects: [],
  projectMembers: [],
  tasks: [],
  subtasks: [],
  comments: [],
  notifications: [],
  activityLogs: []
};

// Global DB Cache
let dbCache: DBStructure | null = null;

export function initDb() {
  if (dbCache) return;

  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      dbCache = JSON.parse(data);
      console.log('Database loaded successfully from file.');
    } else {
      console.log('Database file not found. Creating a new one with seed data.');
      dbCache = { ...DEFAULT_DB };
      seedData();
      saveDb();
    }
  } catch (err) {
    console.error('Failed to initialize database, resetting to default:', err);
    dbCache = { ...DEFAULT_DB };
    seedData();
    saveDb();
  }
}

function saveDb() {
  if (!dbCache) return;
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(dbCache, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving database to file:', err);
  }
}

function seedData() {
  if (!dbCache) return;

  console.log('Seeding initial data...');
  const salt = bcryptjs.genSaltSync(10);
  const passwordHash = bcryptjs.hashSync('password', salt);

  // 1. Seed Users
  const u1: User & { passwordHash: string } = {
    id: 'u-lead',
    email: 'lead@example.com',
    name: 'Alex Chen',
    role: 'lead',
    avatarColor: '#4f46e5', // Indigo
    createdAt: new Date().toISOString(),
    passwordHash
  };

  const u2: User & { passwordHash: string } = {
    id: 'u-member1',
    email: 'member@example.com',
    name: 'Sarah Jenkins',
    role: 'member',
    avatarColor: '#0ea5e9', // Sky
    createdAt: new Date().toISOString(),
    passwordHash
  };

  const u3: User & { passwordHash: string } = {
    id: 'u-mentor',
    email: 'mentor@example.com',
    name: 'Dr. Robert Miller',
    role: 'mentor',
    avatarColor: '#10b981', // Emerald
    createdAt: new Date().toISOString(),
    passwordHash
  };

  dbCache.users.push(u1, u2, u3);

  // 2. Seed Project
  const p1: Project = {
    id: 'p-teamsync',
    name: 'TeamSync Campus App',
    description: 'A collaborative board for building our final-year hackathon and group project management platform.',
    inviteCode: 'CAMPUS-SYNC-2026',
    isArchived: false,
    createdBy: 'u-lead',
    createdAt: new Date().toISOString()
  };

  dbCache.projects.push(p1);

  // 3. Project memberships
  dbCache.projectMembers.push(
    { projectId: 'p-teamsync', userId: 'u-lead', role: 'lead' },
    { projectId: 'p-teamsync', userId: 'u-member1', role: 'member' },
    { projectId: 'p-teamsync', userId: 'u-mentor', role: 'mentor' }
  );

  // 4. Tasks
  const t1: Task = {
    id: 't-db',
    projectId: 'p-teamsync',
    columnId: 'done',
    title: 'Design Database Schema',
    description: 'Outline structures for Users, Projects, Boards, Tasks, Comments, and Notifications. Create relational linkages.',
    due_date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    priority: 'high',
    labels: ['Backend', 'Database'],
    assignees: ['u-lead'],
    position: 0,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  };

  const t2: Task = {
    id: 't-auth',
    projectId: 'p-teamsync',
    columnId: 'inprogress',
    title: 'Implement JWT Auth & Password Hashing',
    description: 'Set up Express API routes for register/login, configure JWT sessions, and use bcryptjs for security on user creations.',
    due_date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days from now
    priority: 'high',
    labels: ['Backend', 'Security'],
    assignees: ['u-lead', 'u-member1'],
    position: 0,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  };

  const t3: Task = {
    id: 't-ui',
    projectId: 'p-teamsync',
    columnId: 'inprogress',
    title: 'Build Kanban Board Frontend View',
    description: 'Construct responsive CSS board grid with cards, filter buttons, drag handlers, and details popups using motion/react.',
    due_date: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(), // 4 days from now
    priority: 'medium',
    labels: ['Frontend', 'UI/UX'],
    assignees: ['u-member1'],
    position: 1,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  };

  const t4: Task = {
    id: 't-socket',
    projectId: 'p-teamsync',
    columnId: 'todo',
    title: 'Integrate WebSockets for Real-time Board Synced Changes',
    description: 'Establish Socket.io bindings to broadcast any task creation, movement, or comments directly to online collaborators.',
    due_date: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day from now! (This will be flagged as at risk since it is in todo!)
    priority: 'high',
    labels: ['Backend', 'Realtime'],
    assignees: ['u-lead'],
    position: 0,
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
  };

  const t5: Task = {
    id: 't-test',
    projectId: 'p-teamsync',
    columnId: 'review',
    title: 'Write Contribution Grading Report Logic',
    description: 'Develop custom metric calculations compiling tasks completed, checklist counts, and participation for instructors.',
    due_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'medium',
    labels: ['Documentation', 'Grading'],
    assignees: ['u-lead'],
    position: 0,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  };

  dbCache.tasks.push(t1, t2, t3, t4, t5);

  // 5. Subtasks
  dbCache.subtasks.push(
    { id: 's1', taskId: 't-db', title: 'Define SQL table keys', isCompleted: true },
    { id: 's2', taskId: 't-db', title: 'Mock up ER Diagram', isCompleted: true },
    { id: 's3', taskId: 't-auth', title: 'Write register route', isCompleted: true },
    { id: 's4', taskId: 't-auth', title: 'Write login verification', isCompleted: false },
    { id: 's5', taskId: 't-auth', title: 'Auth middleware setup', isCompleted: false },
    { id: 's6', taskId: 't-ui', title: 'Create cards markup', isCompleted: true },
    { id: 's7', taskId: 't-ui', title: 'Add drag and drop hooks', isCompleted: false },
    { id: 's8', taskId: 't-socket', title: 'Configure server io emitter', isCompleted: false },
    { id: 's9', taskId: 't-socket', title: 'Connect client listener', isCompleted: false }
  );

  // 6. Comments
  dbCache.comments.push(
    {
      id: 'c1',
      taskId: 't-auth',
      userId: 'u-lead',
      userName: 'Alex Chen',
      userAvatarColor: '#4f46e5',
      content: 'I have successfully implemented the register route. @Sarah Jenkins, can you help write tests for password validation?',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'c2',
      taskId: 't-auth',
      userId: 'u-member1',
      userName: 'Sarah Jenkins',
      userAvatarColor: '#0ea5e9',
      content: 'On it! I will start on this tonight after our lab session.',
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
      parentCommentId: 'c1'
    }
  );

  // 7. Activity Logs
  dbCache.activityLogs.push(
    {
      id: 'l1',
      projectId: 'p-teamsync',
      userId: 'u-lead',
      userName: 'Alex Chen',
      actionType: 'task_created',
      details: 'created task "Design Database Schema"',
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'l2',
      projectId: 'p-teamsync',
      userId: 'u-lead',
      userName: 'Alex Chen',
      actionType: 'task_moved',
      details: 'moved "Design Database Schema" to Done',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'l3',
      projectId: 'p-teamsync',
      userId: 'u-member1',
      userName: 'Sarah Jenkins',
      actionType: 'comment_added',
      details: 'commented on task "Implement JWT Auth & Password Hashing"',
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()
    }
  );

  // 8. Notifications
  dbCache.notifications.push(
    {
      id: 'n1',
      userId: 'u-member1',
      projectId: 'p-teamsync',
      projectName: 'TeamSync Campus App',
      taskId: 't-auth',
      taskTitle: 'Implement JWT Auth & Password Hashing',
      message: 'Alex Chen mentioned you in a comment on "Implement JWT Auth & Password Hashing"',
      isRead: false,
      type: 'mention',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
    }
  );

  console.log('Seed completed successfully!');
}

// === Database Operations ===

// --- Users ---
export function getAllUsers(): User[] {
  initDb();
  return dbCache!.users.map(({ passwordHash, ...user }) => user);
}

export function getUserByEmail(email: string) {
  initDb();
  return dbCache!.users.find(u => u.email.toLowerCase() === email.toLowerCase());
}

export function getUserById(id: string) {
  initDb();
  return dbCache!.users.find(u => u.id === id);
}

export function createUser(email: string, passwordPlain: string, name: string, role: UserRole): User {
  initDb();
  const existing = getUserByEmail(email);
  if (existing) {
    throw new Error('User with this email already exists.');
  }

  const salt = bcryptjs.genSaltSync(10);
  const passwordHash = bcryptjs.hashSync(passwordPlain, salt);

  // Pick a random tailwind-friendly avatar color
  const colors = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6'];
  const avatarColor = colors[Math.floor(Math.random() * colors.length)];

  const newUser = {
    id: 'u-' + Math.random().toString(36).substring(2, 11),
    email,
    name,
    role,
    avatarColor,
    createdAt: new Date().toISOString(),
    passwordHash
  };

  dbCache!.users.push(newUser);
  saveDb();

  const { passwordHash: _, ...userWithoutPassword } = newUser;
  return userWithoutPassword;
}

// --- Projects ---
export function createProject(name: string, description: string, userId: string): Project {
  initDb();
  const pId = 'p-' + Math.random().toString(36).substring(2, 11);
  const inviteCode = 'TS-' + Math.random().toString(36).substring(2, 8).toUpperCase() + '-' + Math.floor(1000 + Math.random() * 9000);

  const newProj: Project = {
    id: pId,
    name,
    description,
    inviteCode,
    isArchived: false,
    createdBy: userId,
    createdAt: new Date().toISOString()
  };

  dbCache!.projects.push(newProj);
  
  // Create membership as Team Lead
  dbCache!.projectMembers.push({
    projectId: pId,
    userId,
    role: 'lead'
  });

  logActivity(pId, userId, 'project_created', `created project "${name}"`);
  saveDb();
  return newProj;
}

export function getProject(id: string): Project | undefined {
  initDb();
  return dbCache!.projects.find(p => p.id === id);
}

export function updateProject(projectId: string, updates: Partial<Project>, userId: string): Project {
  initDb();
  const index = dbCache!.projects.findIndex(p => p.id === projectId);
  if (index === -1) throw new Error('Project not found');
  
  const membership = dbCache!.projectMembers.find(m => m.projectId === projectId && m.userId === userId);
  if (!membership || membership.role !== 'lead') {
    throw new Error('Only project leads can update project settings.');
  }

  const existing = dbCache!.projects[index];
  const updated: Project = {
    ...existing,
    ...updates,
    githubSettings: updates.githubSettings 
      ? { ...existing.githubSettings, ...updates.githubSettings }
      : existing.githubSettings
  };

  dbCache!.projects[index] = updated;
  logActivity(projectId, userId, 'project_updated', `updated project settings`);
  saveDb();
  return updated;
}

export function getProjectMembers(projectId: string): (User & { projectRole: UserRole })[] {
  initDb();
  const memberships = dbCache!.projectMembers.filter(m => m.projectId === projectId);
  const membersList: (User & { projectRole: UserRole })[] = [];

  for (const m of memberships) {
    const u = getUserById(m.userId);
    if (u) {
      membersList.push({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role, // global role
        avatarColor: u.avatarColor,
        createdAt: u.createdAt,
        projectRole: m.role // project-specific overridden role
      });
    }
  }
  return membersList;
}

export function joinProjectByInviteCode(inviteCode: string, userId: string): Project {
  initDb();
  const project = dbCache!.projects.find(p => p.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase());
  if (!project) {
    throw new Error('Invalid project invite code.');
  }

  const alreadyMember = dbCache!.projectMembers.some(m => m.projectId === project.id && m.userId === userId);
  if (alreadyMember) {
    throw new Error('You are already a member of this project.');
  }

  // Determine role based on user's default role or set as member
  const user = getUserById(userId);
  const role: UserRole = user ? user.role : 'member';

  dbCache!.projectMembers.push({
    projectId: project.id,
    userId,
    role
  });

  logActivity(project.id, userId, 'project_joined', `joined the project using invite code`);
  saveDb();
  return project;
}

export function addProjectMember(projectId: string, email: string, projectRole: UserRole): User {
  initDb();
  const user = getUserByEmail(email);
  if (!user) {
    throw new Error(`User with email ${email} not found. They must register first.`);
  }

  const alreadyMember = dbCache!.projectMembers.some(m => m.projectId === projectId && m.userId === user.id);
  if (alreadyMember) {
    throw new Error(`${user.name} is already a member of this project.`);
  }

  dbCache!.projectMembers.push({
    projectId,
    userId: user.id,
    role: projectRole
  });

  logActivity(projectId, user.id, 'member_added', `added teammate ${user.name} as ${projectRole}`);
  
  // Push notification for the added user
  const proj = getProject(projectId);
  createNotificationInternal(user.id, projectId, proj?.name || 'Project', undefined, undefined, `You have been added to project "${proj?.name}" as ${projectRole}`, 'assigned');

  saveDb();
  return user;
}

export function removeProjectMember(projectId: string, userId: string, actingUserId: string) {
  initDb();
  // Don't let team lead remove themselves unless there are other leads
  const memberships = dbCache!.projectMembers.filter(m => m.projectId === projectId);
  const targetMember = memberships.find(m => m.userId === userId);
  if (!targetMember) return;

  if (targetMember.role === 'lead') {
    const leadsCount = memberships.filter(m => m.role === 'lead').length;
    if (leadsCount <= 1 && userId === actingUserId) {
      throw new Error('You are the sole project manager. Promote another teammate before leaving.');
    }
  }

  dbCache!.projectMembers = dbCache!.projectMembers.filter(m => !(m.projectId === projectId && m.userId === userId));
  
  const user = getUserById(userId);
  if (user) {
    logActivity(projectId, actingUserId, 'member_removed', `removed member "${user.name}"`);
  }
  saveDb();
}

export function getUserProjects(userId: string): (Project & { userRole: UserRole })[] {
  initDb();
  const memberships = dbCache!.projectMembers.filter(m => m.userId === userId);
  const result: (Project & { userRole: UserRole })[] = [];

  for (const m of memberships) {
    const p = getProject(m.projectId);
    if (p) {
      result.push({
        ...p,
        userRole: m.role
      });
    }
  }
  // Sort projects by created date descending
  return result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function archiveProject(projectId: string, isArchived: boolean, userId: string) {
  initDb();
  const p = dbCache!.projects.find(proj => proj.id === projectId);
  if (!p) throw new Error('Project not found');

  p.isArchived = isArchived;
  logActivity(projectId, userId, isArchived ? 'project_archived' : 'project_unarchived', isArchived ? 'archived project' : 'unarchived project');
  saveDb();
  return p;
}

export function deleteProject(projectId: string, userId: string) {
  initDb();
  dbCache!.projects = dbCache!.projects.filter(p => p.id !== projectId);
  dbCache!.projectMembers = dbCache!.projectMembers.filter(m => m.projectId !== projectId);
  dbCache!.tasks = dbCache!.tasks.filter(t => t.projectId !== projectId);
  // clean comments, logs, and notifications etc.
  saveDb();
}

// --- Tasks & Kanban ---
export function getProjectTasks(projectId: string): Task[] {
  initDb();
  return dbCache!.tasks
    .filter(t => t.projectId === projectId)
    .sort((a, b) => a.position - b.position);
}

export function createTask(projectId: string, taskData: Omit<Task, 'id' | 'projectId' | 'position' | 'createdAt'>, userId: string): Task {
  initDb();
  const tId = 't-' + Math.random().toString(36).substring(2, 11);
  
  // Calculate position: max position in current columnId + 1
  const existingInColumn = dbCache!.tasks.filter(t => t.projectId === projectId && t.columnId === taskData.columnId);
  const maxPos = existingInColumn.reduce((max, t) => t.position > max ? t.position : max, -1);

  const newTask: Task = {
    ...taskData,
    id: tId,
    projectId,
    position: maxPos + 1,
    createdAt: new Date().toISOString()
  };

  dbCache!.tasks.push(newTask);
  
  const creator = getUserById(userId);
  logActivity(projectId, userId, 'task_created', `created task "${newTask.title}" in column ${newTask.columnId}`);

  // Create notifications for assignees (except the creator)
  if (newTask.assignees && newTask.assignees.length > 0) {
    const proj = getProject(projectId);
    newTask.assignees.forEach(assigneeId => {
      if (assigneeId !== userId) {
        createNotificationInternal(
          assigneeId, 
          projectId, 
          proj?.name || '', 
          newTask.id, 
          newTask.title, 
          `${creator?.name || 'Someone'} assigned you to task "${newTask.title}"`, 
          'assigned'
        );
      }
    });
  }

  saveDb();
  return newTask;
}

export function updateTask(projectId: string, taskId: string, updates: Partial<Task>, userId: string): Task {
  initDb();
  const task = dbCache!.tasks.find(t => t.id === taskId);
  if (!task) throw new Error('Task not found');

  const creator = getUserById(userId);
  const proj = getProject(projectId);

  // Monitor changes for activity and notifications
  const oldAssignees = [...(task.assignees || [])];
  const oldColumn = task.columnId;

  // Apply updates
  Object.assign(task, updates);

  // 1. Check if column changed (status change)
  if (updates.columnId && updates.columnId !== oldColumn) {
    logActivity(projectId, userId, 'task_moved', `moved "${task.title}" to ${updates.columnId}`);
    
    // Notify all task assignees of the column change
    task.assignees.forEach(assigneeId => {
      if (assigneeId !== userId) {
        createNotificationInternal(
          assigneeId,
          projectId,
          proj?.name || '',
          task.id,
          task.title,
          `${creator?.name || 'Someone'} changed status of "${task.title}" to ${updates.columnId}`,
          'status_change'
        );
      }
    });
  } else {
    logActivity(projectId, userId, 'task_updated', `updated details of "${task.title}"`);
  }

  // 2. Check for newly added assignees
  if (updates.assignees) {
    const newlyAssigned = updates.assignees.filter(id => !oldAssignees.includes(id));
    newlyAssigned.forEach(assigneeId => {
      if (assigneeId !== userId) {
        createNotificationInternal(
          assigneeId,
          projectId,
          proj?.name || '',
          task.id,
          task.title,
          `${creator?.name || 'Someone'} assigned you to task "${task.title}"`,
          'assigned'
        );
      }
    });
  }

  saveDb();
  return task;
}

export function moveTask(
  projectId: string, 
  taskId: string, 
  targetColumnId: ColumnId, 
  targetPosition: number, 
  userId: string
): Task[] {
  initDb();
  const task = dbCache!.tasks.find(t => t.id === taskId);
  if (!task) throw new Error('Task not found');

  const oldColumn = task.columnId;
  const oldPos = task.position;

  // Filter tasks in source and target columns
  const allProjectTasks = dbCache!.tasks.filter(t => t.projectId === projectId);

  if (oldColumn === targetColumnId) {
    // Reordering within the same column
    const colTasks = allProjectTasks.filter(t => t.columnId === targetColumnId).sort((a, b) => a.position - b.position);
    // Remove from old position and insert at new
    const [movedTask] = colTasks.splice(oldPos, 1);
    colTasks.splice(targetPosition, 0, movedTask);
    
    // Update positions
    colTasks.forEach((t, index) => {
      t.position = index;
    });
  } else {
    // Moving between columns
    const sourceColTasks = allProjectTasks.filter(t => t.columnId === oldColumn).sort((a, b) => a.position - b.position);
    const destColTasks = allProjectTasks.filter(t => t.columnId === targetColumnId).sort((a, b) => a.position - b.position);

    // Remove from source
    sourceColTasks.splice(oldPos, 1);
    sourceColTasks.forEach((t, index) => { t.position = index; });

    // Insert into destination
    task.columnId = targetColumnId;
    destColTasks.splice(targetPosition, 0, task);
    destColTasks.forEach((t, index) => { t.position = index; });

    // Log the activity
    const user = getUserById(userId);
    logActivity(projectId, userId, 'task_moved', `moved "${task.title}" from ${oldColumn} to ${targetColumnId}`);

    // Notify other assignees
    const proj = getProject(projectId);
    task.assignees.forEach(assigneeId => {
      if (assigneeId !== userId) {
        createNotificationInternal(
          assigneeId,
          projectId,
          proj?.name || '',
          task.id,
          task.title,
          `${user?.name || 'Someone'} moved task "${task.title}" to ${targetColumnId}`,
          'status_change'
        );
      }
    });
  }

  saveDb();
  return getProjectTasks(projectId);
}

export function deleteTask(projectId: string, taskId: string, userId: string) {
  initDb();
  const task = dbCache!.tasks.find(t => t.id === taskId);
  if (!task) return;

  dbCache!.tasks = dbCache!.tasks.filter(t => t.id !== taskId);
  dbCache!.subtasks = dbCache!.subtasks.filter(s => s.taskId !== taskId);
  dbCache!.comments = dbCache!.comments.filter(c => c.taskId !== taskId);

  logActivity(projectId, userId, 'task_deleted', `deleted task "${task.title}"`);
  saveDb();
}

// --- Subtasks ---
export function getTaskSubtasks(taskId: string): Subtask[] {
  initDb();
  return dbCache!.subtasks.filter(s => s.taskId === taskId);
}

export function createSubtask(taskId: string, title: string): Subtask {
  initDb();
  const newSub: Subtask = {
    id: 's-' + Math.random().toString(36).substring(2, 11),
    taskId,
    title,
    isCompleted: false
  };
  dbCache!.subtasks.push(newSub);
  saveDb();
  return newSub;
}

export function updateSubtask(subtaskId: string, isCompleted: boolean): Subtask {
  initDb();
  const sub = dbCache!.subtasks.find(s => s.id === subtaskId);
  if (!sub) throw new Error('Subtask not found');
  sub.isCompleted = isCompleted;
  saveDb();
  return sub;
}

export function deleteSubtask(subtaskId: string) {
  initDb();
  dbCache!.subtasks = dbCache!.subtasks.filter(s => s.id !== subtaskId);
  saveDb();
}

// --- Comments ---
export function getTaskComments(taskId: string): Comment[] {
  initDb();
  return dbCache!.comments.filter(c => c.taskId === taskId).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function createComment(projectId: string, taskId: string, userId: string, content: string, parentCommentId?: string): Comment {
  initDb();
  const user = getUserById(userId);
  if (!user) throw new Error('User not found');

  const newComment: Comment = {
    id: 'c-' + Math.random().toString(36).substring(2, 11),
    taskId,
    userId,
    userName: user.name,
    userAvatarColor: user.avatarColor,
    content,
    createdAt: new Date().toISOString(),
    parentCommentId
  };

  dbCache!.comments.push(newComment);
  
  const task = dbCache!.tasks.find(t => t.id === taskId);
  const proj = dbCache!.projects.find(p => p.id === projectId);
  
  logActivity(projectId, userId, 'comment_added', `commented on task "${task?.title || 'Unknown'}"`);

  // Parse @mentions in comment (e.g., "@Sarah Jenkins")
  // Let's grab all project members to compare names
  const members = getProjectMembers(projectId);
  
  // Find matches like "@Name"
  const mentionMatches = content.match(/@([a-zA-Z\s]+?)(?=[.,!\s]|$)/g);
  if (mentionMatches) {
    const mentionedNames = mentionMatches.map(m => m.substring(1).trim().toLowerCase());
    
    members.forEach(member => {
      // Check if member name is mentioned
      if (mentionedNames.some(name => member.name.toLowerCase().includes(name)) && member.id !== userId) {
        createNotificationInternal(
          member.id,
          projectId,
          proj?.name || '',
          taskId,
          task?.title || '',
          `${user.name} mentioned you in a comment on task "${task?.title}"`,
          'mention'
        );
      }
    });
  }

  // Also notify all other assignees of this task that a comment was added
  if (task) {
    task.assignees.forEach(assigneeId => {
      if (assigneeId !== userId && (!mentionMatches || !members.find(m => m.id === assigneeId))) {
        // If they weren't already notified via @mention, send standard comment notification
        createNotificationInternal(
          assigneeId,
          projectId,
          proj?.name || '',
          taskId,
          task.title,
          `${user.name} commented on assigned task "${task.title}"`,
          'comment'
        );
      }
    });
  }

  saveDb();
  return newComment;
}

// --- Notifications ---
export function getNotifications(userId: string): Notification[] {
  initDb();
  return dbCache!.notifications
    .filter(n => n.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function markNotificationRead(notificationId: string) {
  initDb();
  const notif = dbCache!.notifications.find(n => n.id === notificationId);
  if (notif) {
    notif.isRead = true;
    saveDb();
  }
}

export function markAllNotificationsRead(userId: string) {
  initDb();
  dbCache!.notifications
    .filter(n => n.userId === userId)
    .forEach(n => { n.isRead = true; });
  saveDb();
}

function createNotificationInternal(
  userId: string,
  projectId: string,
  projectName: string,
  taskId: string | undefined,
  taskTitle: string | undefined,
  message: string,
  type: 'mention' | 'assigned' | 'status_change' | 'due_date' | 'comment'
) {
  initDb();
  const newNotif: Notification = {
    id: 'n-' + Math.random().toString(36).substring(2, 11),
    userId,
    projectId,
    projectName,
    taskId,
    taskTitle,
    message,
    isRead: false,
    type,
    createdAt: new Date().toISOString()
  };
  dbCache!.notifications.push(newNotif);
  saveDb();
}

// --- Activity Logs ---
export function logActivity(projectId: string, userId: string, actionType: string, details: string) {
  initDb();
  const user = getUserById(userId);
  const newLog: ActivityLog = {
    id: 'al-' + Math.random().toString(36).substring(2, 11),
    projectId,
    userId,
    userName: user ? user.name : 'Unknown User',
    actionType,
    details,
    createdAt: new Date().toISOString()
  };
  dbCache!.activityLogs.push(newLog);
  saveDb();
}

export function getProjectActivityLogs(projectId: string): ActivityLog[] {
  initDb();
  return dbCache!.activityLogs
    .filter(l => l.projectId === projectId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50); // limit to last 50 entries
}

// === Differentiator features calculation ===

// 1. Contribution Tracker calculation
export function calculateContributionStats(projectId: string): ContributionStats[] {
  initDb();
  const members = getProjectMembers(projectId);
  const tasks = dbCache!.tasks.filter(t => t.projectId === projectId);
  const subtasks = dbCache!.subtasks;

  const totalCompletedTasks = tasks.filter(t => t.columnId === 'done').length;

  const stats: ContributionStats[] = members.map(member => {
    // Filter tasks where member is an assignee
    const assignedTasks = tasks.filter(t => t.assignees.includes(member.id));
    
    const tasksCompleted = assignedTasks.filter(t => t.columnId === 'done').length;
    const tasksInProgress = assignedTasks.filter(t => t.columnId === 'inprogress').length;
    const tasksTodo = assignedTasks.filter(t => t.columnId === 'todo').length;
    const tasksInReview = assignedTasks.filter(t => t.columnId === 'review').length;

    // Subtasks contribution
    // All subtasks of tasks assigned to this user
    const assignedTaskIds = assignedTasks.map(t => t.id);
    const assignedSubtasks = subtasks.filter(s => assignedTaskIds.includes(s.taskId));
    const totalSubtasks = assignedSubtasks.length;
    const completedSubtasks = assignedSubtasks.filter(s => s.isCompleted).length;

    // Contribution weighting algorithm:
    // Completed tasks = 10 pts each
    // In progress tasks = 3 pts each
    // In review tasks = 5 pts each
    // Completed subtasks = 1 pt each
    const workPoints = (tasksCompleted * 10) + (tasksInReview * 5) + (tasksInProgress * 3) + (completedSubtasks * 1);
    
    return {
      userId: member.id,
      userName: member.name,
      avatarColor: member.avatarColor,
      role: member.projectRole,
      tasksCompleted,
      tasksInProgress,
      tasksTodo,
      tasksInReview,
      totalSubtasks,
      completedSubtasks,
      contributionPercentage: workPoints // Will normalize after
    };
  });

  // Normalize contribution percentages to sum to 100%
  const totalPoints = stats.reduce((sum, item) => sum + item.contributionPercentage, 0);
  stats.forEach(item => {
    if (totalPoints > 0) {
      item.contributionPercentage = Math.round((item.contributionPercentage / totalPoints) * 100);
    } else {
      item.contributionPercentage = Math.round(100 / members.length);
    }
  });

  return stats;
}

// 2. Deadline Risk Indicator
export function calculateDeadlineRisks(projectId: string): DeadlineRisk[] {
  initDb();
  const tasks = dbCache!.tasks.filter(t => t.projectId === projectId && t.columnId !== 'done');
  const subtasks = dbCache!.subtasks;
  const now = new Date();

  const risks: DeadlineRisk[] = [];

  for (const task of tasks) {
    const dueDate = new Date(task.due_date);
    const msDiff = dueDate.getTime() - now.getTime();
    const daysRemaining = Math.ceil(msDiff / (1000 * 60 * 60 * 24));

    // Calculate subtasks progress
    const taskSubs = subtasks.filter(s => s.taskId === task.id);
    const totalSubs = taskSubs.length;
    const completedSubs = taskSubs.filter(s => s.isCompleted).length;
    const progressPercent = totalSubs > 0 ? (completedSubs / totalSubs) * 100 : 0;

    let riskLevel: 'low' | 'medium' | 'high' = 'low';
    let reason = 'On track';

    if (daysRemaining < 0) {
      riskLevel = 'high';
      reason = `Overdue by ${Math.abs(daysRemaining)} days and status is ${task.columnId}`;
    } else if (task.columnId === 'todo') {
      if (daysRemaining <= 1) {
        riskLevel = 'high';
        reason = 'Due tomorrow but still in To Do column.';
      } else if (daysRemaining <= 3) {
        riskLevel = 'medium';
        reason = 'Due within 3 days but development has not started.';
      }
    } else if (task.columnId === 'inprogress') {
      if (daysRemaining <= 1 && totalSubs > 0 && progressPercent < 50) {
        riskLevel = 'high';
        reason = `Due in less than 24 hours with only ${Math.round(progressPercent)}% checklists completed.`;
      } else if (daysRemaining <= 2) {
        riskLevel = 'medium';
        reason = 'Due within 48 hours and is currently in progress.';
      }
    } else if (task.columnId === 'review') {
      if (daysRemaining <= 0) {
        riskLevel = 'medium';
        reason = 'In Review but due date is today!';
      }
    }

    // High priority amplifies risk
    if (task.priority === 'high' && daysRemaining <= 3 && riskLevel === 'low') {
      riskLevel = 'medium';
      reason = 'High-priority task due within 3 days; closely monitor progress.';
    }

    risks.push({
      taskId: task.id,
      taskTitle: task.title,
      due_date: task.due_date,
      daysRemaining,
      progressPercent: totalSubs > 0 ? progressPercent : (task.columnId === 'review' ? 75 : task.columnId === 'inprogress' ? 40 : 0),
      riskLevel,
      reason
    });
  }

  // Sort risks by days remaining ascending (soonest due first)
  return risks.sort((a, b) => a.daysRemaining - b.daysRemaining);
}
