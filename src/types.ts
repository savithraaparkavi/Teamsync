/**
 * Shared types for TeamSync (Campus Edition)
 */

export type UserRole = 'lead' | 'member' | 'mentor';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarColor: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  isArchived: boolean;
  createdBy: string;
  createdAt: string;
  githubRepo?: string; // e.g. "facebook/react"
  githubSettings?: {
    syncCommits: boolean;
    syncIssues: boolean;
  };
}

export interface ProjectMember {
  projectId: string;
  userId: string;
  role: UserRole; // Role specifically for this project
}

export type ColumnId = 'todo' | 'inprogress' | 'review' | 'done';

export interface GitHubPR {
  id: string;
  number: number;
  title: string;
  url: string;
  state: 'open' | 'closed' | 'merged';
}

export interface Task {
  id: string;
  projectId: string;
  columnId: ColumnId;
  title: string;
  description: string;
  due_date: string; // ISO String
  priority: 'low' | 'medium' | 'high';
  labels: string[];
  assignees: string[]; // User IDs
  position: number; // For drag and drop sorting
  createdAt: string;
  dependencies?: string[]; // IDs of tasks that must be completed before this task can be worked on
  attachments?: { id: string; name: string; url: string; createdAt: string }[];
  githubPrs?: GitHubPR[];
  githubSource?: {
    type: 'commit' | 'issue';
    id: string;
    url: string;
    refName: string;
  };
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
}

export interface Comment {
  id: string;
  taskId: string;
  userId: string;
  userName: string; // Denormalized for easy rendering
  userAvatarColor: string;
  content: string;
  createdAt: string;
  parentCommentId?: string; // Threaded discussion support
}

export type NotificationType = 'mention' | 'assigned' | 'status_change' | 'due_date' | 'comment';

export interface Notification {
  id: string;
  userId: string;
  projectId: string;
  projectName: string;
  taskId?: string;
  taskTitle?: string;
  message: string;
  isRead: boolean;
  type: NotificationType;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  actionType: string; // e.g., 'task_created', 'task_moved', 'comment_added'
  details: string; // Human readable explanation
  createdAt: string;
}

export interface ContributionStats {
  userId: string;
  userName: string;
  avatarColor: string;
  role: UserRole;
  tasksCompleted: number;
  tasksInProgress: number;
  tasksTodo: number;
  tasksInReview: number;
  totalSubtasks: number;
  completedSubtasks: number;
  contributionPercentage: number;
}

export interface DeadlineRisk {
  taskId: string;
  taskTitle: string;
  due_date: string;
  daysRemaining: number;
  progressPercent: number; // subtasks completed ratio or general progress
  riskLevel: 'low' | 'medium' | 'high';
  reason: string;
}
