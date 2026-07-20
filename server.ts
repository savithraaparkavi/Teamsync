import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { createServer as createViteServer } from 'vite';

import {
  initDb,
  createUser,
  getUserByEmail,
  getUserById,
  getAllUsers,
  createProject,
  getProject,
  updateProject,
  getUserProjects,
  getProjectMembers,
  joinProjectByInviteCode,
  addProjectMember,
  removeProjectMember,
  archiveProject,
  deleteProject,
  getProjectTasks,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  getTaskSubtasks,
  createSubtask,
  updateSubtask,
  deleteSubtask,
  getTaskComments,
  createComment,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getProjectActivityLogs,
  calculateContributionStats,
  calculateDeadlineRisks
} from './server/db';
import { ColumnId } from './src/types';

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'TEAMS_SYNC_CAMPUS_SECRET_2026_KEY';

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize JSON database
  initDb();

  // Create standard HTTP server and attach Socket.io
  const server = http.createServer(app);
  const io = new SocketServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  // Socket.io Connections & Rooms
  io.on('connection', (socket) => {
    console.log(`Socket client connected: ${socket.id}`);

    // Join user-specific notification room
    socket.on('join_user', (userId: string) => {
      socket.join(`user:${userId}`);
      console.log(`Socket ${socket.id} joined user room user:${userId}`);
    });

    // Join project specific room
    socket.on('join_project', (projectId: string) => {
      socket.join(`project:${projectId}`);
      console.log(`Socket ${socket.id} joined project room project:${projectId}`);
    });

    socket.on('leave_project', (projectId: string) => {
      socket.leave(`project:${projectId}`);
      console.log(`Socket ${socket.id} left project room project:${projectId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Socket client disconnected: ${socket.id}`);
    });
  });

  // Helper to emit real-time updates safely
  function emitToProject(projectId: string, eventName: string, data: any) {
    io.to(`project:${projectId}`).emit(eventName, data);
  }

  function emitToUser(userId: string, eventName: string, data: any) {
    io.to(`user:${userId}`).emit(eventName, data);
  }

  // --- Auth Middleware ---
  interface AuthenticatedRequest extends Request {
    userId?: string;
  }

  function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      res.status(401).json({ error: 'Access token required' });
      return;
    }

    jwt.verify(token, JWT_SECRET, (err, decoded: any) => {
      if (err) {
        res.status(403).json({ error: 'Invalid or expired token' });
        return;
      }
      req.userId = decoded.userId;
      next();
    });
  }

  // ================= API ROUTES =================

  // --- User Authentication ---
  app.post('/api/auth/signup', (req: Request, res: Response) => {
    try {
      const { email, password, name, role } = req.body;
      if (!email || !password || !name || !role) {
        res.status(400).json({ error: 'Missing required signup fields' });
        return;
      }

      const user = createUser(email, password, name, role);
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

      res.status(201).json({ user, token });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: 'Missing email or password' });
        return;
      }

      const user = getUserByEmail(email);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      // Verify Password (direct compare inside DB since we handle hashing check there)
      const bcryptjs = require('bcryptjs');
      const isValid = bcryptjs.compareSync(password, user.passwordHash);
      if (!isValid) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
      const { passwordHash: _, ...userWithoutPassword } = user;

      res.json({ user: userWithoutPassword, token });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = getUserById(req.userId!);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      const { passwordHash: _, ...userWithoutPassword } = user as any;
      res.json(userWithoutPassword);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/users', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(getAllUsers());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Projects ---
  app.get('/api/projects', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const projects = getUserProjects(req.userId!);
      res.json(projects);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, description } = req.body;
      if (!name) {
        res.status(400).json({ error: 'Project name is required' });
        return;
      }
      const project = createProject(name, description || '', req.userId!);
      res.status(201).json(project);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects/join', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { inviteCode } = req.body;
      if (!inviteCode) {
        res.status(400).json({ error: 'Invite code is required' });
        return;
      }
      const project = joinProjectByInviteCode(inviteCode, req.userId!);
      res.json(project);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/projects/:id', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const project = getProject(req.params.id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      res.json(project);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/projects/:id', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, description, githubRepo, githubSettings } = req.body;
      const updated = updateProject(req.params.id, {
        name,
        description,
        githubRepo,
        githubSettings
      }, req.userId!);
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/projects/:id/github/pulls', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const project = getProject(req.params.id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const repo = project.githubRepo;
      if (!repo || !repo.includes('/')) {
        res.json([]);
        return;
      }

      try {
        const response = await fetch(`https://api.github.com/repos/${repo}/pulls?state=all&per_page=15`, {
          headers: {
            'User-Agent': 'TeamSync-Campus-Application/1.0',
            'Accept': 'application/vnd.github.v3+json'
          }
        });
        if (!response.ok) {
          throw new Error(`GitHub responded with ${response.status}`);
        }
        const pullsData: any = await response.json();
        const pulls = pullsData.map((pr: any) => ({
          id: String(pr.id),
          number: pr.number,
          title: pr.title,
          url: pr.html_url,
          state: pr.merged_at ? 'merged' : pr.state
        }));
        res.json(pulls);
      } catch (error: any) {
        console.warn(`Fallback to simulated PRs for ${repo}:`, error.message);
        const simulatedPulls = [
          { id: 'pr-101', number: 101, title: 'feat: Add user invite verification', url: `https://github.com/${repo}/pull/101`, state: 'merged' },
          { id: 'pr-102', number: 102, title: 'fix: Adjust task alignment on kanban board', url: `https://github.com/${repo}/pull/102`, state: 'open' },
          { id: 'pr-103', number: 103, title: 'docs: Update deployment instructions', url: `https://github.com/${repo}/pull/103`, state: 'closed' },
          { id: 'pr-104', number: 104, title: 'feat: Integrate notification bell logic', url: `https://github.com/${repo}/pull/104`, state: 'open' },
          { id: 'pr-105', number: 105, title: 'refactor: Clean up redundant state hooks', url: `https://github.com/${repo}/pull/105`, state: 'merged' }
        ];
        res.json(simulatedPulls);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/github/sync', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const project = getProject(req.params.id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const repo = project.githubRepo;
      if (!repo || !repo.includes('/')) {
        res.status(400).json({ error: 'GitHub repository not configured or invalid' });
        return;
      }

      let githubIssues: any[] = [];
      let githubCommits: any[] = [];

      try {
        const issuesRes = await fetch(`https://api.github.com/repos/${repo}/issues?state=all&per_page=15`, {
          headers: {
            'User-Agent': 'TeamSync-Campus-Application/1.0',
            'Accept': 'application/vnd.github.v3+json'
          }
        });
        if (issuesRes.ok) {
          githubIssues = await issuesRes.json();
        } else {
          throw new Error(`Issues status ${issuesRes.status}`);
        }

        const commitsRes = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=15`, {
          headers: {
            'User-Agent': 'TeamSync-Campus-Application/1.0',
            'Accept': 'application/vnd.github.v3+json'
          }
        });
        if (commitsRes.ok) {
          githubCommits = await commitsRes.json();
        } else {
          throw new Error(`Commits status ${commitsRes.status}`);
        }
      } catch (err: any) {
        console.warn(`Real GitHub Sync failed. Falling back to simulations. Error:`, err.message);
        githubIssues = [
          {
            id: 2001,
            number: 42,
            title: `Resolve high memory consumption during dashboard rendering`,
            body: `Several users report high latency when switching rapidly between board and stats tabs. Memory leak profile suggests a missing useEffect cleanup in Recharts wrapper.`,
            state: 'open',
            html_url: `https://github.com/${repo}/issues/42`,
            labels: [{ name: 'bug' }, { name: 'high' }]
          },
          {
            id: 2002,
            number: 43,
            title: `Support Markdown parsing in task description view`,
            body: `As a mentor, I want to write formatted checklists and requirements in the task card body. We should render description as markdown.`,
            state: 'open',
            html_url: `https://github.com/${repo}/issues/43`,
            labels: [{ name: 'enhancement' }]
          },
          {
            id: 2003,
            number: 44,
            title: `Fix JWT session token expiration handling`,
            body: `Ensure that when a 401 Unauthorized is intercepted on axios/api requests, the user is redirected to registration/auth with state cleared.`,
            state: 'closed',
            html_url: `https://github.com/${repo}/issues/44`,
            labels: [{ name: 'bug' }]
          }
        ];

        githubCommits = [
          {
            sha: 'c1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0',
            commit: {
              message: 'feat: Add task dependency validation checking closes #44',
              author: {
                name: 'Alex Chen',
                date: new Date().toISOString()
              }
            },
            html_url: `https://github.com/${repo}/commit/c1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0`
          },
          {
            sha: 'e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0c1a2b3c4d5',
            commit: {
              message: 'fix: Adjust layout margins for small display screens',
              author: {
                name: 'Sarah Jenkins',
                date: new Date(Date.now() - 3600000).toISOString()
              }
            },
            html_url: `https://github.com/${repo}/commit/e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0c1a2b3c4d5`
          }
        ];
      }

      const existingTasks = getProjectTasks(project.id);
      let importedIssuesCount = 0;
      let importedCommitsCount = 0;

      if (project.githubSettings?.syncIssues !== false) {
        for (const issue of githubIssues) {
          if (issue.pull_request) continue;

          const sourceId = String(issue.id || issue.number);
          const exists = existingTasks.some(t => t.githubSource?.id === sourceId);
          if (!exists) {
            const labels = ['GitHub-Issue'];
            if (issue.labels) {
              issue.labels.forEach((l: any) => labels.push(l.name));
            }
            createTask(project.id, {
              title: `[Issue #${issue.number}] ${issue.title}`,
              description: issue.body || 'No description provided.',
              due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
              columnId: issue.state === 'closed' ? 'done' : 'todo',
              priority: labels.some(l => l.toLowerCase().includes('bug') || l.toLowerCase().includes('high')) ? 'high' : 'medium',
              labels,
              assignees: [],
              dependencies: [],
              attachments: [],
              githubPrs: [],
              githubSource: {
                type: 'issue',
                id: sourceId,
                url: issue.html_url,
                refName: `#${issue.number}`
              }
            }, req.userId!);
            importedIssuesCount++;
          }
        }
      }

      if (project.githubSettings?.syncCommits) {
        for (const commitObj of githubCommits) {
          const sha = commitObj.sha;
          const exists = existingTasks.some(t => t.githubSource?.id === sha);
          if (!exists) {
            const message = commitObj.commit.message.split('\n')[0];
            const authorName = commitObj.commit.author?.name || 'GitHub Developer';
            const authorDate = commitObj.commit.author?.date;
            const url = commitObj.html_url || `https://github.com/${repo}/commit/${sha}`;

            createTask(project.id, {
              title: `[Commit] ${message}`,
              description: `Committed by ${authorName} on ${authorDate ? new Date(authorDate).toLocaleString() : 'N/A'}.\n\nSHA: ${sha}`,
              due_date: new Date().toISOString(),
              columnId: 'done',
              priority: 'low',
              labels: ['GitHub-Commit'],
              assignees: [],
              dependencies: [],
              attachments: [],
              githubPrs: [],
              githubSource: {
                type: 'commit',
                id: sha,
                url,
                refName: sha.substring(0, 7)
              }
            }, req.userId!);
            importedCommitsCount++;
          }
        }
      }

      if (project.githubSettings?.syncCommits) {
        const reloadedTasks = getProjectTasks(project.id);
        for (const commitObj of githubCommits) {
          const message = commitObj.commit.message;
          const match = message.match(/(?:close|closes|closed|fix|fixes|fixed|resolve|resolves|resolved)\s+#(\d+)/i);
          if (match) {
            const issueNumber = match[1];
            const targetRefName = `#${issueNumber}`;
            const unresolvedTask = reloadedTasks.find(t => t.githubSource?.type === 'issue' && t.githubSource?.refName === targetRefName && t.columnId !== 'done');
            if (unresolvedTask) {
              updateTask(project.id, unresolvedTask.id, { columnId: 'done' }, req.userId!);
            }
          }
        }
      }

      res.json({
        success: true,
        importedIssuesCount,
        importedCommitsCount,
        repo
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/projects/:id/members', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const members = getProjectMembers(req.params.id);
      res.json(members);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/members', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { email, role } = req.body;
      if (!email || !role) {
        res.status(400).json({ error: 'Teammate email and role are required' });
        return;
      }

      const invitedUser = addProjectMember(req.params.id, email, role);
      
      // Notify client rooms
      emitToProject(req.params.id, 'members_updated', { projectId: req.params.id });
      emitToUser(invitedUser.id, 'notification_received', { message: 'You joined a new project' });

      res.status(201).json(invitedUser);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/projects/:id/members/:memberId', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      removeProjectMember(req.params.id, req.params.memberId, req.userId!);
      
      emitToProject(req.params.id, 'members_updated', { projectId: req.params.id });
      emitToUser(req.params.memberId, 'notification_received', { message: 'You left/were removed from a project' });

      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/archive', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { isArchived } = req.body;
      const project = archiveProject(req.params.id, !!isArchived, req.userId!);
      
      emitToProject(req.params.id, 'project_updated', project);
      res.json(project);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/projects/:id', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      deleteProject(req.params.id, req.userId!);
      emitToProject(req.params.id, 'project_deleted', { projectId: req.params.id });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Tasks ---
  app.get('/api/projects/:id/tasks', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const tasks = getProjectTasks(req.params.id);
      res.json(tasks);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/tasks', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const task = createTask(req.params.id, req.body, req.userId!);
      
      // Notify board collaborators
      emitToProject(req.params.id, 'board_updated', { action: 'task_created', task });
      
      // Notify assignees (excluding creator)
      if (task.assignees) {
        task.assignees.forEach(assigneeId => {
          if (assigneeId !== req.userId) {
            emitToUser(assigneeId, 'notification_received', { message: `New task assigned: ${task.title}` });
          }
        });
      }

      res.status(201).json(task);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put('/api/projects/:id/tasks/:taskId', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const updatedTask = updateTask(req.params.id, req.params.taskId, req.body, req.userId!);
      
      emitToProject(req.params.id, 'board_updated', { action: 'task_updated', task: updatedTask });
      
      if (updatedTask.assignees) {
        updatedTask.assignees.forEach(assigneeId => {
          if (assigneeId !== req.userId) {
            emitToUser(assigneeId, 'notification_received', { message: `Task details updated: ${updatedTask.title}` });
          }
        });
      }

      res.json(updatedTask);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/tasks/:taskId/move', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { columnId, position } = req.body;
      if (!columnId || position === undefined) {
        res.status(400).json({ error: 'columnId and position are required' });
        return;
      }

      const tasks = moveTask(req.params.id, req.params.taskId, columnId as ColumnId, position, req.userId!);
      emitToProject(req.params.id, 'board_updated', { action: 'task_moved', tasks });

      // Notify other assignees of this specific task
      const movedTask = tasks.find(t => t.id === req.params.taskId);
      if (movedTask && movedTask.assignees) {
        movedTask.assignees.forEach(assigneeId => {
          if (assigneeId !== req.userId) {
            emitToUser(assigneeId, 'notification_received', { message: `Task moved to ${columnId}: ${movedTask.title}` });
          }
        });
      }

      res.json(tasks);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/projects/:id/tasks/:taskId', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      deleteTask(req.params.id, req.params.taskId, req.userId!);
      emitToProject(req.params.id, 'board_updated', { action: 'task_deleted', taskId: req.params.taskId });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Subtasks ---
  app.get('/api/tasks/:taskId/subtasks', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(getTaskSubtasks(req.params.taskId));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/tasks/:taskId/subtasks', authenticateToken, (req: Request, res: Response) => {
    try {
      const { title } = req.body;
      const subtask = createSubtask(req.params.taskId, title);
      res.status(201).json(subtask);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put('/api/subtasks/:subtaskId', authenticateToken, (req: Request, res: Response) => {
    try {
      const { isCompleted } = req.body;
      const subtask = updateSubtask(req.params.subtaskId, !!isCompleted);
      res.json(subtask);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/subtasks/:subtaskId', authenticateToken, (req: Request, res: Response) => {
    try {
      deleteSubtask(req.params.subtaskId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Comments ---
  app.get('/api/tasks/:taskId/comments', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(getTaskComments(req.params.taskId));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/projects/:id/tasks/:taskId/comments', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { content, parentCommentId } = req.body;
      if (!content) {
        res.status(400).json({ error: 'Comment content is required' });
        return;
      }

      const comment = createComment(req.params.id, req.params.taskId, req.userId!, content, parentCommentId);
      
      // Notify clients currently viewing the task details
      emitToProject(req.params.id, 'comment_added', { comment, taskId: req.params.taskId });
      
      // Notify active rooms for users mentioned or assigned
      const members = getProjectMembers(req.params.id);
      members.forEach(member => {
        if (member.id !== req.userId) {
          emitToUser(member.id, 'notification_received', { message: `New activity on task comments` });
        }
      });

      res.status(201).json(comment);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Notifications ---
  app.get('/api/notifications', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      res.json(getNotifications(req.userId!));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/notifications/read', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      markAllNotificationsRead(req.userId!);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/notifications/:id/read', authenticateToken, (req: Request, res: Response) => {
    try {
      markNotificationRead(req.params.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Activity logs ---
  app.get('/api/projects/:id/activity', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(getProjectActivityLogs(req.params.id));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Contribution & Deadline Risk Dashboards ---
  app.get('/api/projects/:id/contribution', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(calculateContributionStats(req.params.id));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/projects/:id/risks', authenticateToken, (req: Request, res: Response) => {
    try {
      res.json(calculateDeadlineRisks(req.params.id));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ================= VITE CLIENT OR STANDALONE STATIC MIDDLEWARE =================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Use http server instead of express app to handle WebSockets upgrades
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running in ${process.env.NODE_ENV || 'development'} mode on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal dev server crash during startup:', err);
});
