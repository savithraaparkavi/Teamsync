import React, { useState, useEffect, useRef } from 'react';
import { User, Project, Notification, UserRole } from '../types';
import { api } from '../lib/api';
import { 
  GraduationCap, Bell, Moon, Sun, LogOut, ChevronDown, Plus, Link, Check, CheckSquare, 
  UserPlus, Shield, Clock, MessageSquare, AlertCircle, Calendar, Settings, BarChart2, Kanban, Activity
} from 'lucide-react';

interface NavbarProps {
  user: User;
  projects: (Project & { userRole: UserRole })[];
  activeProject: (Project & { userRole: UserRole }) | null;
  onProjectChange: (project: Project & { userRole: UserRole }) => void;
  onRefreshProjects: () => void;
  onLogout: () => void;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function Navbar({
  user,
  projects,
  activeProject,
  onProjectChange,
  onRefreshProjects,
  onLogout,
  activeTab,
  onTabChange
}: NavbarProps) {
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showJoinProject, setShowJoinProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [joinInviteCode, setJoinInviteCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const notifRef = useRef<HTMLDivElement>(null);
  const projRef = useRef<HTMLDivElement>(null);

  // Initialize Theme
  useEffect(() => {
    const storedTheme = localStorage.getItem('teamsync_theme');
    const isDark = storedTheme === 'dark' || (!storedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
      setTheme('dark');
    } else {
      document.documentElement.classList.remove('dark');
      setTheme('light');
    }
  }, []);

  const toggleTheme = () => {
    if (theme === 'light') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('teamsync_theme', 'dark');
      setTheme('dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('teamsync_theme', 'light');
      setTheme('light');
    }
  };

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      const data = await api.get<Notification[]>('/notifications');
      setNotifications(data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // Poll notifications every 15s as fallback
    return () => clearInterval(interval);
  }, []);

  // Event listener to close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (projRef.current && !projRef.current.contains(event.target as Node)) {
        setShowProjectDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newProjectName.trim()) return;

    try {
      const proj = await api.post<Project>('/projects', {
        name: newProjectName,
        description: newProjectDesc
      });
      onRefreshProjects();
      setShowCreateProject(false);
      setNewProjectName('');
      setNewProjectDesc('');
      // Switch to the newly created project
      onProjectChange({ ...proj, userRole: 'lead' });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create project');
    }
  };

  const handleJoinProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!joinInviteCode.trim()) return;

    try {
      const proj = await api.post<Project>('/projects/join', {
        inviteCode: joinInviteCode
      });
      onRefreshProjects();
      setShowJoinProject(false);
      setJoinInviteCode('');
      onProjectChange({ ...proj, userRole: 'member' });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to join project. Verify the code.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read');
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const clickNotification = async (n: Notification) => {
    try {
      if (!n.isRead) {
        await api.post(`/notifications/${n.id}/read`);
        setNotifications(notifications.map(item => item.id === n.id ? { ...item, isRead: true } : item));
      }
      setShowNotifications(false);
      onTabChange('board');
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const roleLabels: Record<UserRole, string> = {
    lead: 'Team Lead',
    member: 'Member',
    mentor: 'Mentor/Faculty'
  };

  const roleColors: Record<UserRole, string> = {
    lead: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
    member: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
    mentor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
  };

  return (
    <nav className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-40 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          
          {/* Left: Brand & Project Dropdown */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => onTabChange('board')}>
              <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20">
                <GraduationCap size={20} />
              </div>
              <span className="font-display font-bold text-lg text-gray-900 dark:text-white tracking-tight hidden sm:inline">
                TeamSync
              </span>
            </div>

            {/* Project Picker Dropdown */}
            <div className="relative" ref={projRef}>
              <button
                id="project-selector-btn"
                onClick={() => setShowProjectDropdown(!showProjectDropdown)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 text-sm font-medium text-gray-700 dark:text-gray-300 transition-colors"
              >
                <span className="max-w-[140px] sm:max-w-[200px] truncate">
                  {activeProject ? activeProject.name : 'Select Project'}
                </span>
                <ChevronDown size={14} className="text-gray-400" />
              </button>

              {showProjectDropdown && (
                <div id="project-dropdown-list" className="absolute left-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-xl py-2 z-50">
                  <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-slate-800 mb-1">
                    Your Academic Projects
                  </div>
                  
                  {projects.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 italic">
                      No projects active. Create or join one below.
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto">
                      {projects.map((proj) => (
                        <button
                          key={proj.id}
                          onClick={() => {
                            onProjectChange(proj);
                            setShowProjectDropdown(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-slate-800 flex justify-between items-center transition-colors ${
                            activeProject?.id === proj.id 
                              ? 'bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 font-semibold' 
                              : 'text-gray-700 dark:text-gray-300'
                          }`}
                        >
                          <div className="truncate pr-2">
                            <div className="truncate">{proj.name}</div>
                            {proj.isArchived && (
                              <span className="text-[10px] bg-amber-100 dark:bg-amber-950/30 text-amber-800 dark:text-amber-400 px-1.5 py-0.2 rounded font-normal">
                                Archived
                              </span>
                            )}
                          </div>
                          {activeProject?.id === proj.id && <Check size={14} className="shrink-0 text-indigo-600 dark:text-indigo-400" />}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-gray-100 dark:border-slate-800 mt-2 pt-2 px-2 flex flex-col gap-1">
                    <button
                      id="create-project-btn"
                      onClick={() => {
                        setShowCreateProject(true);
                        setShowProjectDropdown(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 rounded-lg text-left transition-colors cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Create New Project</span>
                    </button>
                    <button
                      id="join-project-btn"
                      onClick={() => {
                        setShowJoinProject(true);
                        setShowProjectDropdown(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg text-left transition-colors cursor-pointer"
                    >
                      <Link size={14} />
                      <span>Join with Invite Code</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center Tabs: Only visible if a project is loaded */}
          {activeProject && (
            <div className="hidden md:flex items-center gap-1">
              <button
                id="tab-board"
                onClick={() => onTabChange('board')}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'board'
                    ? 'bg-gray-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                <Kanban size={16} />
                <span>Kanban Board</span>
              </button>
              <button
                id="tab-stats"
                onClick={() => onTabChange('stats')}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'stats'
                    ? 'bg-gray-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                <BarChart2 size={16} />
                <span>Contribution & Risks</span>
              </button>
              <button
                id="tab-calendar"
                onClick={() => onTabChange('calendar')}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'calendar'
                    ? 'bg-gray-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                <Calendar size={16} />
                <span>Deadlines Calendar</span>
              </button>
              <button
                id="tab-activity"
                onClick={() => onTabChange('activity')}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'activity'
                    ? 'bg-gray-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                <Activity size={16} />
                <span>Activity Feed</span>
              </button>
              <button
                id="tab-settings"
                onClick={() => onTabChange('settings')}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'settings'
                    ? 'bg-gray-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                <Settings size={16} />
                <span>Teammates & Settings</span>
              </button>
            </div>
          )}

          {/* Right: Notifications, DarkMode, Profile, Logout */}
          <div className="flex items-center gap-2 sm:gap-4">
            
            {/* Dark Mode Toggle */}
            <button
              id="theme-toggle-btn"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-slate-800 transition-colors"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Notification Bell Dropdown */}
            <div className="relative animate-fade-in" ref={notifRef}>
              <button
                id="notification-bell-btn"
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-slate-800 transition-colors relative"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span id="notif-badge" className="absolute top-1.5 right-1.5 h-4 w-4 bg-rose-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div id="notifications-dropdown-menu" className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-gray-100 dark:border-slate-800 flex justify-between items-center">
                    <span className="font-semibold text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Campus Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        id="mark-all-read-btn"
                        onClick={markAllRead}
                        className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-sm text-center text-gray-500 dark:text-gray-400 italic">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => clickNotification(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-slate-800/50 border-b border-gray-50 dark:border-slate-800/30 flex gap-3 transition-colors ${
                            !n.isRead ? 'bg-indigo-50/20 dark:bg-indigo-950/10' : ''
                          }`}
                        >
                          <div className="mt-0.5 shrink-0 text-indigo-500">
                            {n.type === 'mention' && <MessageSquare size={14} className="text-purple-500" />}
                            {n.type === 'assigned' && <UserPlus size={14} className="text-blue-500" />}
                            {n.type === 'status_change' && <CheckSquare size={14} className="text-emerald-500" />}
                            {n.type === 'due_date' && <Clock size={14} className="text-amber-500" />}
                            {n.type === 'comment' && <MessageSquare size={14} className="text-sky-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs text-gray-700 dark:text-gray-300 leading-normal ${!n.isRead ? 'font-medium' : ''}`}>
                              {n.message}
                            </p>
                            <span className="text-[10px] text-gray-400 block mt-1">
                              {new Date(n.createdAt).toLocaleDateString()} at {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          {!n.isRead && (
                            <div className="h-2 w-2 rounded-full bg-indigo-600 self-center shrink-0"></div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Info */}
            <div className="flex items-center gap-2 border-l border-gray-200 dark:border-slate-800 pl-3">
              <div
                className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm"
                style={{ backgroundColor: user.avatarColor }}
                title={`${user.name} (${roleLabels[user.role]})`}
              >
                {user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
              </div>
              <div className="hidden lg:block text-left">
                <div className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[100px]">
                  {user.name}
                </div>
                <div className={`text-[9px] font-medium px-1.5 py-0.2 rounded inline-block ${roleColors[activeProject?.userRole || user.role]}`}>
                  {roleLabels[activeProject?.userRole || user.role]}
                </div>
              </div>

              {/* Logout button */}
              <button
                id="logout-btn"
                onClick={onLogout}
                className="p-2 text-gray-500 hover:text-rose-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut size={16} />
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* --- CREATE PROJECT MODAL --- */}
      {showCreateProject && (
        <div id="create-project-modal" className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus size={18} className="text-indigo-600" />
              <span>Create Campus Project</span>
            </h3>

            {errorMsg && (
              <div className="mb-4 p-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 text-rose-700 dark:text-rose-300 rounded text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Project Title
                </label>
                <input
                  id="new-project-name"
                  type="text"
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Senior Capstone Project / Hackathon Alpha"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Brief Description
                </label>
                <textarea
                  id="new-project-desc"
                  rows={3}
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  placeholder="What is the team building? Mention course number or goals..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateProject(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-slate-800 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  id="create-project-submit-btn"
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                >
                  Create Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- JOIN PROJECT MODAL --- */}
      {showJoinProject && (
        <div id="join-project-modal" className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl p-6">
            <h3 className="text-lg font-bold font-display text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <Link size={18} className="text-indigo-600" />
              <span>Join with Invite Code</span>
            </h3>

            {errorMsg && (
              <div className="mb-4 p-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 text-rose-700 dark:text-rose-300 rounded text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleJoinProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Invite Code
                </label>
                <input
                  id="join-invite-code"
                  type="text"
                  required
                  value={joinInviteCode}
                  onChange={(e) => setJoinInviteCode(e.target.value)}
                  placeholder="e.g. CAMPUS-SYNC-2026"
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-center uppercase tracking-widest font-mono"
                />
                <p className="text-[10px] text-gray-400 mt-1 pl-1">
                  Enter the invite code generated by your Team Lead under Board Settings.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowJoinProject(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-slate-800 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  id="join-project-submit-btn"
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                >
                  Join Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </nav>
  );
}
