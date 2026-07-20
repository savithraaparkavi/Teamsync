import React, { useState, useEffect } from 'react';
import { Project, User, ActivityLog, UserRole } from '../types';
import { api } from '../lib/api';
import { 
  Users, UserPlus, Shield, Settings, Copy, Check, LogOut, Trash2, 
  Archive, FileText, AlertTriangle, Clock, PlaySquare,
  GitBranch, GitPullRequest, GitCommit, RefreshCw, Github
} from 'lucide-react';

interface ProjectSettingsProps {
  project: Project & { userRole: string };
  projectMembers: (User & { projectRole: string })[];
  currentUserId: string;
  onRefreshMembers: () => void;
  onRefreshProjects: () => void;
  onSelectProject: (p: any) => void;
  onTabChange: (tab: string) => void;
}

export default function ProjectSettings({
  project,
  projectMembers,
  currentUserId,
  onRefreshMembers,
  onRefreshProjects,
  onSelectProject,
  onTabChange
}: ProjectSettingsProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('member');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [githubRepo, setGithubRepo] = useState(project.githubRepo || '');
  const [syncIssues, setSyncIssues] = useState(project.githubSettings?.syncIssues !== false);
  const [syncCommits, setSyncCommits] = useState(project.githubSettings?.syncCommits || false);
  const [githubSaveSuccess, setGithubSaveSuccess] = useState('');
  const [githubSaveError, setGithubSaveError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ success: boolean; importedIssuesCount: number; importedCommitsCount: number; repo: string } | null>(null);

  useEffect(() => {
    setGithubRepo(project.githubRepo || '');
    setSyncIssues(project.githubSettings?.syncIssues !== false);
    setSyncCommits(project.githubSettings?.syncCommits || false);
    setSyncResult(null);
    setGithubSaveSuccess('');
    setGithubSaveError('');
  }, [project.id, project.githubRepo, project.githubSettings]);

  const isLead = project.userRole === 'lead';
  const isReadOnly = project.userRole === 'mentor';

  // Load activity logs
  const loadLogs = async () => {
    try {
      setLogsLoading(true);
      const data = await api.get<ActivityLog[]>(`/projects/${project.id}/activity`);
      setActivityLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [project.id]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(project.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    const link = `${window.location.origin}?joinCode=${project.inviteCode}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleAddTeammate = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    setInviteSuccess('');

    if (!inviteEmail.trim()) return;

    try {
      await api.post(`/projects/${project.id}/members`, {
        email: inviteEmail,
        role: inviteRole
      });
      setInviteSuccess(`Successfully added classmate to project!`);
      setInviteEmail('');
      onRefreshMembers();
      loadLogs();
    } catch (err: any) {
      setInviteError(err.message || 'Failed to add classmate. Verify they have created a TeamSync account.');
    }
  };

  const handleRemoveTeammate = async (memberId: string) => {
    const matched = projectMembers.find(m => m.id === memberId);
    if (!matched) return;

    const actionText = memberId === currentUserId ? 'leave this project' : `kick ${matched.name} from the project`;
    if (window.confirm(`Are you absolutely sure you want to ${actionText}?`)) {
      try {
        await api.delete(`/projects/${project.id}/members/${memberId}`);
        onRefreshMembers();
        loadLogs();

        if (memberId === currentUserId) {
          // If leaving, reload projects and redirect
          onRefreshProjects();
          onSelectProject(null);
          onTabChange('board');
        }
      } catch (err: any) {
        alert(err.message || 'Operation failed.');
      }
    }
  };

  const handleToggleArchive = async () => {
    if (!isLead) return;
    const actionText = project.isArchived ? 'Activate' : 'Archive';
    if (window.confirm(`Are you sure you want to ${actionText.toLowerCase()} this board?`)) {
      try {
        await api.post(`/projects/${project.id}/archive`, {
          isArchived: !project.isArchived
        });
        onRefreshProjects();
        onSelectProject({ ...project, isArchived: !project.isArchived });
        loadLogs();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteProject = async () => {
    if (!isLead) return;
    if (window.confirm('CRITICAL WARNING: This will permanently DELETE this project, all tasks, checklists, logs, and comments. This cannot be undone. Type OK to confirm.')) {
      try {
        await api.delete(`/projects/${project.id}`);
        onRefreshProjects();
        onSelectProject(null);
        onTabChange('board');
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSaveGithubSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setGithubSaveSuccess('');
    setGithubSaveError('');
    
    if (githubRepo.trim() && !githubRepo.includes('/')) {
      setGithubSaveError('Please use "owner/repo" format (e.g., facebook/react)');
      return;
    }

    try {
      const updatedProject = await api.put<Project>(`/projects/${project.id}`, {
        name: project.name,
        description: project.description,
        githubRepo: githubRepo.trim() || undefined,
        githubSettings: {
          syncIssues,
          syncCommits
        }
      });
      setGithubSaveSuccess('GitHub repository settings saved successfully!');
      onSelectProject({
        ...project,
        githubRepo: updatedProject.githubRepo,
        githubSettings: updatedProject.githubSettings
      });
      onRefreshProjects();
      loadLogs();
    } catch (err: any) {
      setGithubSaveError(err.message || 'Failed to save settings.');
    }
  };

  const handleSyncGithub = async () => {
    setSyncing(true);
    setSyncResult(null);
    setGithubSaveError('');
    try {
      const result = await api.post<{ success: boolean; importedIssuesCount: number; importedCommitsCount: number; repo: string }>(
        `/projects/${project.id}/github/sync`,
        {}
      );
      setSyncResult(result);
      onRefreshMembers();
      loadLogs();
    } catch (err: any) {
      setGithubSaveError(err.message || 'Synchronization failed.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div id="settings-wrapper" className="grid grid-cols-1 xl:grid-cols-3 gap-8 animate-fade-in">
      
      {/* Left Column (Span 2): Teammates & Workspace Settings */}
      <div className="xl:col-span-2 space-y-6">
        
        {/* Project Profile / Metadata Invite Info */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm transition-colors">
          <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2 border-b border-gray-150 dark:border-slate-800 pb-4 mb-4">
            <Settings size={18} className="text-indigo-600" />
            <span>Teammate Collaboration Invitations</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Share Code */}
            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl border border-gray-200 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300">Invite Code</h4>
                <p className="text-[11px] text-gray-400 mt-0.5">Let other students join via this code in their selector dropdown.</p>
              </div>
              <div className="flex gap-2 mt-4">
                <input
                  type="text"
                  readOnly
                  value={project.inviteCode}
                  className="flex-1 px-3 py-1.5 text-xs font-mono font-bold tracking-widest text-center border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-gray-800 dark:text-gray-200 rounded-lg outline-none"
                />
                <button
                  onClick={handleCopyCode}
                  className="p-2 bg-white hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-300 dark:border-slate-800 text-gray-600 dark:text-gray-300 rounded-lg cursor-pointer transition-colors"
                >
                  {copiedCode ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                </button>
              </div>
            </div>

            {/* Direct Join Link */}
            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl border border-gray-200 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300">Shareable Signup Link</h4>
                <p className="text-[11px] text-gray-400 mt-0.5">Direct signup or join url for quick campus emails.</p>
              </div>
              <div className="flex gap-2 mt-4">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/join/${project.inviteCode}`}
                  className="flex-1 px-3 py-1.5 text-[10px] text-gray-500 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-800 rounded-lg outline-none truncate"
                />
                <button
                  onClick={handleCopyLink}
                  className="p-2 bg-white hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-300 dark:border-slate-800 text-gray-600 dark:text-gray-300 rounded-lg cursor-pointer transition-colors"
                >
                  {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* GitHub Repository Connection */}
        <div id="github-settings-card" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm transition-colors">
          <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center justify-between border-b border-gray-150 dark:border-slate-800 pb-4 mb-4">
            <div className="flex items-center gap-2">
              <Github size={18} className="text-gray-900 dark:text-white" />
              <span>GitHub Repository Integration</span>
            </div>
            {project.githubRepo && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Connected
              </span>
            )}
          </h3>

          <form onSubmit={handleSaveGithubSettings} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                GitHub Repository Path
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 text-xs pointer-events-none">
                    github.com/
                  </span>
                  <input
                    type="text"
                    disabled={isReadOnly || !isLead}
                    placeholder="owner/repository (e.g. facebook/react)"
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    className="w-full pl-24 pr-3 py-2 text-xs border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-gray-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
                {!isReadOnly && isLead && (
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    Save Settings
                  </button>
                )}
              </div>
              <p className="text-[10px] text-gray-400 mt-1">
                Link this campus workspace with a real GitHub repository to sync commits and issues automatically.
              </p>
            </div>

            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl border border-gray-150 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                <Settings size={13} className="text-indigo-600" />
                Sync Preferences
              </h4>

              <div className="space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isReadOnly || !isLead}
                    checked={syncIssues}
                    onChange={(e) => setSyncIssues(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                      Sync GitHub Issues as Tasks
                    </span>
                    <span className="block text-[10px] text-gray-400">
                      Imports open & closed GitHub issues as interactive task cards under the Todo column.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isReadOnly || !isLead}
                    checked={syncCommits}
                    onChange={(e) => setSyncCommits(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                      Sync GitHub Commits as Completed Tasks
                    </span>
                    <span className="block text-[10px] text-gray-400">
                      Imports repository commits into the Done column to record contribution histories. Matches closing keywords (e.g., "closes #42") to resolve linked tasks.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {githubSaveSuccess && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-3 py-2 rounded-lg border border-emerald-100 dark:border-emerald-900/30">
                {githubSaveSuccess}
              </p>
            )}
            {githubSaveError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-lg border border-red-100 dark:border-red-900/30">
                {githubSaveError}
              </p>
            )}

            {project.githubRepo && (
              <div className="pt-2 flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleSyncGithub}
                  disabled={syncing}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 text-xs font-semibold rounded-lg shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <RefreshCw size={14} className={`${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Synchronizing Repository...' : 'Sync Repository Now'}</span>
                </button>

                {project.githubRepo && (
                  <a
                    href={`https://github.com/${project.githubRepo}`}
                    target="_blank"
                    rel="noreferrer"
                    referrerPolicy="no-referrer"
                    className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                  >
                    View on GitHub &rarr;
                  </a>
                )}
              </div>
            )}

            {syncResult && (
              <div className="bg-indigo-50/40 dark:bg-indigo-950/15 border border-indigo-100 dark:border-indigo-900/40 p-4 rounded-xl mt-4 animate-fade-in space-y-2">
                <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1">
                  <Check size={14} className="text-emerald-500" />
                  <span>Synchronization Complete!</span>
                </h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Successfully connected with <span className="font-mono font-semibold">{syncResult.repo}</span>. Here is the import summary:
                </p>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-gray-150 dark:border-slate-800/80">
                    <span className="block text-[10px] text-gray-400 uppercase font-bold">Issues Synced</span>
                    <span className="text-lg font-bold text-gray-800 dark:text-gray-100">+{syncResult.importedIssuesCount}</span>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-gray-150 dark:border-slate-800/80">
                    <span className="block text-[10px] text-gray-400 uppercase font-bold">Commits Synced</span>
                    <span className="text-lg font-bold text-gray-800 dark:text-gray-100">+{syncResult.importedCommitsCount}</span>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* List of active Members & Invites Form */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm transition-colors">
          <div className="flex justify-between items-center border-b border-gray-150 dark:border-slate-800 pb-4 mb-6">
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <Users size={18} className="text-indigo-600" />
              <span>Project Teammates ({projectMembers.length})</span>
            </h3>
          </div>

          {/* Add Teammate by Email */}
          {!isReadOnly && isLead && (
            <form onSubmit={handleAddTeammate} className="bg-indigo-50/20 dark:bg-indigo-950/10 border border-indigo-100 dark:border-indigo-900/40 p-4 rounded-xl mb-6 space-y-4">
              <h4 className="text-xs font-bold text-indigo-950 dark:text-indigo-300 flex items-center gap-1">
                <UserPlus size={14} />
                <span>Invite Classmate to Board</span>
              </h4>

              {inviteError && (
                <div className="p-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 text-rose-700 dark:text-rose-300 text-[11px] rounded">
                  {inviteError}
                </div>
              )}
              {inviteSuccess && (
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-[11px] rounded">
                  {inviteSuccess}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  required
                  placeholder="Student email (e.g. member@example.com)"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none"
                />

                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="px-3 py-2 text-xs border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-700 dark:text-gray-300 focus:outline-none"
                >
                  <option value="member">Teammate Member</option>
                  <option value="lead">Project Co-Lead</option>
                  <option value="mentor">Faculty Evaluator (Read-Only)</option>
                </select>

                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Add Teammate
                </button>
              </div>
              <p className="text-[10px] text-gray-400">
                Notice: Teammates must already have a registered account on TeamSync.
              </p>
            </form>
          )}

          {/* Members Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-300">
              <thead>
                <tr className="border-b border-gray-150 dark:border-slate-800/60 text-gray-400 uppercase text-[10px] tracking-wider">
                  <th className="pb-3 font-semibold">Student Name</th>
                  <th className="pb-3 font-semibold">Campus Email</th>
                  <th className="pb-3 font-semibold">Project Role</th>
                  <th className="pb-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800/40">
                {projectMembers.map((member) => {
                  const roleColors = {
                    lead: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-400',
                    member: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-400',
                    mentor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400'
                  };

                  return (
                    <tr key={member.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-900/30 transition-colors">
                      <td className="py-3 flex items-center gap-2.5 font-semibold text-gray-900 dark:text-white">
                        <div className="h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ backgroundColor: member.avatarColor }}>
                          {member.name[0].toUpperCase()}
                        </div>
                        <span className="truncate max-w-[120px]">{member.name} {member.id === currentUserId ? '(You)' : ''}</span>
                      </td>
                      <td className="py-3 text-gray-500 dark:text-gray-400">{member.email}</td>
                      <td className="py-3">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded capitalize ${roleColors[member.projectRole]}`}>
                          {member.projectRole}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {/* Remove or Leave controls */}
                        {isLead && member.id !== currentUserId && member.projectRole !== 'lead' && (
                          <button
                            onClick={() => handleRemoveTeammate(member.id)}
                            className="text-rose-600 dark:text-rose-400 hover:underline font-semibold text-[11px] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                        {member.id === currentUserId && (
                          <button
                            onClick={() => handleRemoveTeammate(member.id)}
                            className="text-rose-600 dark:text-rose-400 hover:underline font-semibold text-[11px] flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <LogOut size={12} />
                            <span>Leave</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lead Admin Destructive Settings (Archive/Delete) */}
        {isLead && (
          <div className="bg-rose-50/10 dark:bg-rose-950/5 border border-rose-100 dark:border-rose-900/50 rounded-2xl p-6 shadow-sm transition-colors">
            <h3 className="font-display font-bold text-base text-rose-800 dark:text-rose-400 flex items-center gap-2 border-b border-rose-150/40 dark:border-rose-900/30 pb-4 mb-4">
              <AlertTriangle size={18} />
              <span>Danger & Administrative Actions</span>
            </h3>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200">
                    {project.isArchived ? 'Activate Board' : 'Archive Board'}
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    {project.isArchived 
                      ? 'Re-activate this board to resume deliveries and tracking.' 
                      : 'Lock this board in read-only mode for academic grading presentation.'}
                  </p>
                </div>
                <button
                  id="archive-project-toggle-btn"
                  onClick={handleToggleArchive}
                  className="px-3 py-1.5 border border-gray-300 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Archive size={14} />
                  <span>{project.isArchived ? 'Re-activate Board' : 'Archive Board'}</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-t border-rose-150/25 dark:border-rose-900/20 pt-4">
                <div>
                  <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400">
                    Permanently Delete Project
                  </h4>
                  <p className="text-[11px] text-gray-400">
                    Wipes this project board, subtasks, discussion threads, and contribution metrics entirely. Warning: This cannot be undone!
                  </p>
                </div>
                <button
                  id="delete-project-btn"
                  onClick={handleDeleteProject}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer shadow-md shadow-rose-600/10"
                >
                  <Trash2 size={14} />
                  <span>Delete Project</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Right Column: Dynamic Project Activity Timeline Feed */}
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm transition-colors">
          <div className="border-b border-gray-150 dark:border-slate-800 pb-4 mb-4 flex justify-between items-center">
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <Clock size={18} className="text-indigo-600" />
              <span>Project Activity Feed</span>
            </h3>
            <button
              onClick={loadLogs}
              className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Refresh
            </button>
          </div>

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-gray-400 dark:text-gray-500 italic text-center py-6">
                No activity logs found for this project yet.
              </p>
            ) : (
              activityLogs.map((log) => (
                <div key={log.id} className="flex gap-3 text-xs leading-normal relative pl-1.5">
                  {/* Timeline bullet line indicator */}
                  <div className="absolute top-1 left-3.5 bottom-0 w-0.5 bg-gray-100 dark:bg-slate-800 -z-10"></div>
                  
                  {/* Timeline bullet icon */}
                  <div className="h-5.5 w-5.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
                    <Clock size={10} className="text-indigo-500" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-gray-700 dark:text-gray-300">
                      <span className="font-bold text-gray-950 dark:text-white">{log.userName}</span>{' '}
                      {log.details}
                    </p>
                    <span className="text-[10px] text-gray-400 block mt-1">
                      {new Date(log.createdAt).toLocaleDateString()} at {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
