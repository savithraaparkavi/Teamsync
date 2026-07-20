import React, { useState, useEffect } from 'react';
import { User, Project, Task, UserRole, DeadlineRisk } from './types';
import { api, initSocket, getSocket, disconnectSocket } from './lib/api';

import Navbar from './components/Navbar';
import AuthPage from './components/AuthPage';
import KanbanBoard from './components/KanbanBoard';
import TaskDetailsModal from './components/TaskDetailsModal';
import DashboardStats from './components/DashboardStats';
import CalendarView from './components/CalendarView';
import ProjectSettings from './components/ProjectSettings';
import ActivityFeed from './components/ActivityFeed';

import { 
  Plus, Link, GraduationCap, ArrowRight, CheckSquare, Bell, Calendar, Award 
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Active Project & State
  const [projects, setProjects] = useState<(Project & { userRole: UserRole })[]>([]);
  const [activeProject, setActiveProject] = useState<(Project & { userRole: UserRole }) | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectMembers, setProjectMembers] = useState<(User & { projectRole: string })[]>([]);
  const [mentorRisks, setMentorRisks] = useState<DeadlineRisk[]>([]);

  // Open modal / subviews
  const [activeTab, setActiveTab] = useState<string>('board');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // In-App Toast Notifications
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'warn' } | null>(null);

  // Empty state actions
  const [showCreateProj, setShowCreateProj] = useState(false);
  const [showJoinProj, setShowJoinProj] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [joinInviteCode, setJoinInviteCode] = useState('');
  const [projActionError, setProjActionError] = useState('');

  // 1. Initial login verification
  const checkAuth = async () => {
    try {
      setLoading(true);
      const currentUser = await api.get<User>('/auth/me');
      setUser(currentUser);
      initSocket(currentUser.id);
      await loadProjects();
    } catch (err) {
      console.log('No valid session found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  // 2. Fetch projects of the active user
  const loadProjects = async () => {
    try {
      const userProjects = await api.get<(Project & { userRole: UserRole })[]>('/projects');
      setProjects(userProjects);

      // Restore previously open project if possible, or select first
      const savedProjId = localStorage.getItem('teamsync_active_project_id');
      const matched = userProjects.find(p => p.id === savedProjId);

      if (matched) {
        setActiveProject(matched);
      } else if (userProjects.length > 0) {
        setActiveProject(userProjects[0]);
        localStorage.setItem('teamsync_active_project_id', userProjects[0].id);
      }
    } catch (err) {
      console.error('Failed to load user projects:', err);
    }
  };

  // 3. Load Board details when active project switches
  const loadBoardData = async () => {
    if (!activeProject) return;

    try {
      // Fetch Tasks
      const projectTasks = await api.get<Task[]>(`/projects/${activeProject.id}/tasks`);
      setTasks(projectTasks);

      // Fetch Members
      const members = await api.get<(User & { projectRole: string })[]>(`/projects/${activeProject.id}/members`);
      setProjectMembers(members);

      // Fetch Deadline Risks (pre-computed on server side!)
      const riskData = await api.get<DeadlineRisk[]>(`/projects/${activeProject.id}/risks`);
      setMentorRisks(riskData);
    } catch (err) {
      console.error('Failed to load board details:', err);
    }
  };

  useEffect(() => {
    if (activeProject) {
      loadBoardData();

      // Configure room on socket server
      const socket = getSocket();
      if (socket) {
        socket.emit('join_project', activeProject.id);

        // Real-time synchronization event listeners!
        socket.on('board_updated', (payload: any) => {
          console.log('Real-time board update payload received:', payload);
          loadBoardData();
        });

        socket.on('members_updated', () => {
          loadBoardData();
        });

        socket.on('project_updated', (updatedProj: any) => {
          if (updatedProj.id === activeProject.id) {
            setActiveProject({ ...activeProject, ...updatedProj });
          }
        });
      }
    }

    return () => {
      const socket = getSocket();
      if (socket && activeProject) {
        socket.emit('leave_project', activeProject.id);
        socket.off('board_updated');
        socket.off('members_updated');
        socket.off('project_updated');
      }
    };
  }, [activeProject?.id]);

  // Handle Toast popups
  useEffect(() => {
    const socket = getSocket();
    if (socket) {
      socket.on('notification_received', (payload: any) => {
        showToast(payload.message || 'New notification received!', 'info');
      });
    }
    return () => {
      const socket = getSocket();
      socket?.off('notification_received');
    };
  }, [user]);

  const showToast = (message: string, type: 'success' | 'info' | 'warn' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  const handleAuthSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser);
    initSocket(authenticatedUser.id);
    loadProjects();
    showToast(`Welcome back, ${authenticatedUser.name}!`, 'success');
  };

  const handleLogout = () => {
    setUser(null);
    setProjects([]);
    setActiveProject(null);
    setTasks([]);
    setProjectMembers([]);
    disconnectSocket();
    localStorage.removeItem('teamsync_token');
    localStorage.removeItem('teamsync_active_project_id');
  };

  const handleActiveProjectChange = (project: Project & { userRole: UserRole }) => {
    setActiveProject(project);
    localStorage.setItem('teamsync_active_project_id', project.id);
    setActiveTab('board'); // Reset tab back to Kanban
  };

  // Empty state creation/join handlers
  const handleEmptyCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjActionError('');
    if (!newProjName.trim() || !user) return;

    try {
      const p = await api.post<Project>('/projects', {
        name: newProjName,
        description: newProjDesc
      });
      setNewProjName('');
      setNewProjDesc('');
      setShowCreateProj(false);
      showToast('Project created successfully!', 'success');
      
      // Refresh list and select
      const userProjects = await api.get<(Project & { userRole: UserRole })[]>('/projects');
      setProjects(userProjects);
      const newProjSelected = userProjects.find(item => item.id === p.id);
      if (newProjSelected) {
        handleActiveProjectChange(newProjSelected);
      }
    } catch (err: any) {
      setProjActionError(err.message || 'Failed to create project');
    }
  };

  const handleEmptyJoinProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjActionError('');
    if (!joinInviteCode.trim()) return;

    try {
      const p = await api.post<Project>('/projects/join', {
        inviteCode: joinInviteCode
      });
      setJoinInviteCode('');
      setShowJoinProj(false);
      showToast('Successfully joined the class project!', 'success');

      // Refresh list and select
      const userProjects = await api.get<(Project & { userRole: UserRole })[]>('/projects');
      setProjects(userProjects);
      const matched = userProjects.find(item => item.id === p.id);
      if (matched) {
        handleActiveProjectChange(matched);
      }
    } catch (err: any) {
      setProjActionError(err.message || 'Invalid invite code or already a member.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950 transition-colors">
        <div className="flex flex-col items-center">
          <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3"></div>
          <p className="text-sm text-gray-500 font-semibold font-display">Initializing TeamSync Campus Board...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={handleAuthSuccess} />;
  }

  const isProjectArchived = activeProject?.isArchived;

  return (
    <div id="app-root" className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-gray-100 transition-colors bg-dot-pattern">
      
      {/* Header Navbar */}
      <Navbar
        user={user}
        projects={projects}
        activeProject={activeProject}
        onProjectChange={handleActiveProjectChange}
        onRefreshProjects={loadProjects}
        onLogout={handleLogout}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* Floating Toast Notification alerts */}
      {toast && (
        <div id="toast-notification" className="fixed top-20 right-6 z-50 bg-indigo-600 border border-indigo-500 dark:bg-indigo-950 dark:border-indigo-900/50 p-4 rounded-xl shadow-2xl max-w-sm flex items-center gap-3 animate-fade-in text-white">
          <Bell size={18} className="shrink-0 animate-bounce" />
          <div className="flex-1 text-xs font-semibold leading-normal">
            {toast.message}
          </div>
        </div>
      )}

      {/* Main Body Stage */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Case 1: Active Project exists */}
        {activeProject ? (
          <div className="space-y-6">
            
            {/* Title / Info Row */}
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-gray-200 dark:border-slate-800 pb-4 gap-4">
              <div>
                <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                  <span>{activeProject.name}</span>
                  {isProjectArchived && (
                    <span className="text-xs bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 px-2 py-0.5 rounded-full font-sans font-semibold">
                      Archived / View Only
                    </span>
                  )}
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-2xl">
                  {activeProject.description || 'No description provided. Click Teammates & Settings to configure details.'}
                </p>
              </div>

              {/* Sub navbar tabs (Mobile layout fallback) */}
              <div className="flex md:hidden items-center gap-1 overflow-x-auto pb-1 max-w-full">
                <button
                  onClick={() => setActiveTab('board')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    activeTab === 'board' ? 'bg-indigo-600 text-white' : 'bg-gray-150 text-gray-600 dark:bg-slate-800 dark:text-gray-400'
                  }`}
                >
                  Board
                </button>
                <button
                  onClick={() => setActiveTab('stats')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    activeTab === 'stats' ? 'bg-indigo-600 text-white' : 'bg-gray-150 text-gray-600 dark:bg-slate-800 dark:text-gray-400'
                  }`}
                >
                  Grading Share
                </button>
                <button
                  onClick={() => setActiveTab('calendar')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    activeTab === 'calendar' ? 'bg-indigo-600 text-white' : 'bg-gray-150 text-gray-600 dark:bg-slate-800 dark:text-gray-400'
                  }`}
                >
                  Calendar
                </button>
                <button
                  onClick={() => setActiveTab('activity')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    activeTab === 'activity' ? 'bg-indigo-600 text-white' : 'bg-gray-150 text-gray-600 dark:bg-slate-800 dark:text-gray-400'
                  }`}
                >
                  Activity
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'bg-gray-150 text-gray-600 dark:bg-slate-800 dark:text-gray-400'
                  }`}
                >
                  Settings
                </button>
              </div>
            </div>

            {/* Tab Rendering */}
            {activeTab === 'board' && (
              <KanbanBoard
                project={activeProject}
                users={projectMembers}
                tasks={tasks}
                onRefreshTasks={loadBoardData}
                onOpenTaskDetails={setActiveTaskId}
                mentorRisks={mentorRisks}
              />
            )}

            {activeTab === 'stats' && (
              <DashboardStats 
                projectId={activeProject.id}
                project={activeProject}
                projectMembers={projectMembers}
                tasks={tasks}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                tasks={tasks}
                onOpenTaskDetails={setActiveTaskId}
              />
            )}

            {activeTab === 'activity' && (
              <ActivityFeed
                project={activeProject}
                projectMembers={projectMembers}
              />
            )}

            {activeTab === 'settings' && (
              <ProjectSettings
                project={activeProject}
                projectMembers={projectMembers}
                currentUserId={user.id}
                onRefreshMembers={loadBoardData}
                onRefreshProjects={loadProjects}
                onSelectProject={setActiveProject}
                onTabChange={setActiveTab}
              />
            )}

          </div>
        ) : (
          
          /* Case 2: Zero projects active (First Time Onboarding Empty State) */
          <div id="first-time-onboarding" className="max-w-2xl mx-auto py-12 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-gray-200 dark:border-slate-800 shadow-xl text-center space-y-8 animate-fade-in mt-10">
            <div className="flex flex-col items-center">
              <div className="h-16 w-16 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/10 mb-4">
                <GraduationCap size={36} />
              </div>
              <h2 className="text-2xl font-bold font-display text-gray-900 dark:text-white">
                Welcome to TeamSync, {user.name.split(' ')[0]}!
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 max-w-md mx-auto">
                Set up a high-contrast collaborative board or join your classmates to track fair grading contributions and hit deadlines.
              </p>
            </div>

            {projActionError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs rounded-xl">
                {projActionError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Option A: Create Project */}
              <div className="bg-gray-50 dark:bg-slate-950/40 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between text-left">
                <div>
                  <h3 className="font-display font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5 mb-2">
                    <Plus size={16} className="text-indigo-600" />
                    <span>Create Academic Board</span>
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-normal mb-4">
                    Become Team Lead. Initiate checklists, invite members, and configure contribution weightings.
                  </p>
                </div>
                
                {showCreateProj ? (
                  <form onSubmit={handleEmptyCreateProject} className="space-y-3 mt-4 animate-fade-in">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Capstone 2026 Group 4"
                      value={newProjName}
                      onChange={(e) => setNewProjName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-gray-300 dark:border-slate-800 rounded bg-white dark:bg-slate-900 text-xs focus:outline-none"
                    />
                    <textarea
                      placeholder="Brief Description..."
                      value={newProjDesc}
                      onChange={(e) => setNewProjDesc(e.target.value)}
                      rows={2}
                      className="w-full px-2.5 py-1.5 border border-gray-300 dark:border-slate-800 rounded bg-white dark:bg-slate-900 text-xs focus:outline-none resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateProj(false)}
                        className="px-3 py-1 text-[11px] border border-gray-300 dark:border-slate-800 rounded text-gray-500 font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-3 py-1 text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold"
                      >
                        Submit
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => {
                      setShowCreateProj(true);
                      setShowJoinProj(false);
                      setProjActionError('');
                    }}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>Create Project Board</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>

              {/* Option B: Join with invite code */}
              <div className="bg-gray-50 dark:bg-slate-950/40 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between text-left">
                <div>
                  <h3 className="font-display font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5 mb-2">
                    <Link size={16} className="text-indigo-600" />
                    <span>Join Classmate Board</span>
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-normal mb-4">
                    Paste an invite code provided by your Team Lead to instantly sync and begin contributing tasks.
                  </p>
                </div>

                {showJoinProj ? (
                  <form onSubmit={handleEmptyJoinProject} className="space-y-3 mt-4 animate-fade-in">
                    <input
                      type="text"
                      required
                      placeholder="e.g. CAMPUS-SYNC-2026"
                      value={joinInviteCode}
                      onChange={(e) => setJoinInviteCode(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-gray-300 dark:border-slate-800 rounded bg-white dark:bg-slate-900 text-xs text-center uppercase tracking-wider font-semibold focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowJoinProj(false)}
                        className="px-3 py-1 text-[11px] border border-gray-300 dark:border-slate-800 rounded text-gray-500 font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-3 py-1 text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold"
                      >
                        Join
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => {
                      setShowJoinProj(true);
                      setShowCreateProj(false);
                      setProjActionError('');
                    }}
                    className="w-full py-2 border border-gray-300 dark:border-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>Enter Invite Code</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>

            </div>

          </div>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="border-t border-gray-200 dark:border-slate-800/60 mt-16 py-6 text-center text-xs text-gray-400">
        TeamSync Campus App © 2026. Made with Google AI Studio and Express + Vite.
      </footer>

      {/* --- TASK DETAILS DIALOG POPUP --- */}
      {activeTaskId && activeProject && (
        <TaskDetailsModal
          taskId={activeTaskId}
          projectId={activeProject.id}
          userRole={activeProject.userRole}
          projectMembers={projectMembers}
          onClose={() => setActiveTaskId(null)}
          onRefreshBoard={loadBoardData}
        />
      )}

    </div>
  );
}
