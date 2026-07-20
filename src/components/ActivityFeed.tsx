import React, { useState, useEffect } from 'react';
import { ActivityLog, User, Project } from '../types';
import { api } from '../lib/api';
import {
  Activity, Search, RefreshCw, Filter, User as UserIcon, Calendar,
  PlusCircle, ArrowLeftRight, Edit3, Trash2, MessageSquare, 
  UserPlus, UserMinus, Sparkles, FolderPlus, Archive, CheckCircle
} from 'lucide-react';

interface ActivityFeedProps {
  project: Project;
  projectMembers: User[];
}

export default function ActivityFeed({ project, projectMembers }: ActivityFeedProps) {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);

  // Load activity logs
  const fetchLogs = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await api.get<ActivityLog[]>(`/projects/${project.id}/activity`);
      setLogs(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load project activity feed');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [project.id]);

  // Map actionTypes to visual styles (icon, background, border, text color)
  const getActionTypeStyle = (type: string) => {
    switch (type) {
      case 'task_created':
        return {
          icon: <PlusCircle size={14} />,
          bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
          textColor: 'text-emerald-600 dark:text-emerald-400',
          borderColor: 'border-emerald-200 dark:border-emerald-800/60',
          label: 'Task Created'
        };
      case 'task_moved':
        return {
          icon: <ArrowLeftRight size={14} />,
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/30',
          textColor: 'text-indigo-600 dark:text-indigo-400',
          borderColor: 'border-indigo-200 dark:border-indigo-800/60',
          label: 'Task Moved'
        };
      case 'task_updated':
        return {
          icon: <Edit3 size={14} />,
          bgColor: 'bg-blue-50 dark:bg-blue-950/30',
          textColor: 'text-blue-600 dark:text-blue-400',
          borderColor: 'border-blue-200 dark:border-blue-800/60',
          label: 'Task Updated'
        };
      case 'task_deleted':
        return {
          icon: <Trash2 size={14} />,
          bgColor: 'bg-rose-50 dark:bg-rose-950/30',
          textColor: 'text-rose-600 dark:text-rose-400',
          borderColor: 'border-rose-200 dark:border-rose-800/60',
          label: 'Task Deleted'
        };
      case 'comment_added':
        return {
          icon: <MessageSquare size={14} />,
          bgColor: 'bg-purple-50 dark:bg-purple-950/30',
          textColor: 'text-purple-600 dark:text-purple-400',
          borderColor: 'border-purple-200 dark:border-purple-800/60',
          label: 'Comment Added'
        };
      case 'member_added':
        return {
          icon: <UserPlus size={14} />,
          bgColor: 'bg-teal-50 dark:bg-teal-950/30',
          textColor: 'text-teal-600 dark:text-teal-400',
          borderColor: 'border-teal-200 dark:border-teal-800/60',
          label: 'Teammate Added'
        };
      case 'member_removed':
        return {
          icon: <UserMinus size={14} />,
          bgColor: 'bg-amber-50 dark:bg-amber-950/30',
          textColor: 'text-amber-600 dark:text-amber-400',
          borderColor: 'border-amber-200 dark:border-amber-800/60',
          label: 'Teammate Removed'
        };
      case 'project_joined':
        return {
          icon: <Sparkles size={14} />,
          bgColor: 'bg-violet-50 dark:bg-violet-950/30',
          textColor: 'text-violet-600 dark:text-violet-400',
          borderColor: 'border-violet-200 dark:border-violet-800/60',
          label: 'Project Joined'
        };
      case 'project_created':
        return {
          icon: <FolderPlus size={14} />,
          bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
          textColor: 'text-emerald-600 dark:text-emerald-400',
          borderColor: 'border-emerald-200 dark:border-emerald-800/60',
          label: 'Project Initialized'
        };
      case 'project_archived':
      case 'project_unarchived':
        return {
          icon: <Archive size={14} />,
          bgColor: 'bg-slate-100 dark:bg-slate-800',
          textColor: 'text-slate-600 dark:text-slate-400',
          borderColor: 'border-slate-200 dark:border-slate-700',
          label: 'Project Archive State'
        };
      default:
        return {
          icon: <CheckCircle size={14} />,
          bgColor: 'bg-gray-50 dark:bg-slate-800',
          textColor: 'text-gray-600 dark:text-gray-400',
          borderColor: 'border-gray-200 dark:border-slate-700',
          label: 'System Log'
        };
    }
  };

  // Human-readable time relative format helper
  const formatRelativeTime = (isoString: string): string => {
    try {
      const now = new Date();
      const past = new Date(isoString);
      const diffMs = now.getTime() - past.getTime();

      if (isNaN(diffMs) || diffMs < 0) {
        return 'Just now';
      }

      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHr = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHr / 24);

      if (diffSec < 45) {
        return 'Just now';
      } else if (diffMin < 60) {
        return `${diffMin}m ago`;
      } else if (diffHr < 24) {
        return `${diffHr}h ago`;
      } else if (diffDay === 1) {
        return 'Yesterday';
      } else if (diffDay < 7) {
        return `${diffDay}d ago`;
      } else {
        return past.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      }
    } catch {
      return 'Recent';
    }
  };

  // Full calendar date tooltips helper
  const formatFullDateTime = (isoString: string): string => {
    try {
      return new Date(isoString).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    } catch {
      return '';
    }
  };

  // Filter & Search calculation
  const filteredLogs = logs.filter(log => {
    // 1. Action Type Filter Grouping
    if (selectedType !== 'all') {
      if (selectedType === 'tasks') {
        if (!['task_created', 'task_moved', 'task_updated', 'task_deleted'].includes(log.actionType)) return false;
      } else if (selectedType === 'teammates') {
        if (!['member_added', 'member_removed', 'project_joined'].includes(log.actionType)) return false;
      } else if (selectedType === 'comments') {
        if (log.actionType !== 'comment_added') return false;
      } else if (selectedType === 'project') {
        if (!['project_created', 'project_archived', 'project_unarchived'].includes(log.actionType)) return false;
      }
    }

    // 2. Member filter
    if (selectedMember !== 'all' && log.userId !== selectedMember) {
      return false;
    }

    // 3. Text Search
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchDetails = log.details.toLowerCase().includes(q);
      const matchUser = log.userName.toLowerCase().includes(q);
      const matchType = log.actionType.toLowerCase().replace('_', ' ').includes(q);
      if (!matchDetails && !matchUser && !matchType) return false;
    }

    return true;
  });

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedType('all');
    setSelectedMember('all');
  };

  return (
    <div id="activity-feed-container" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm animate-fade-in transition-all">
      
      {/* Activity Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-150 dark:border-slate-800 pb-5 mb-6 gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 rounded-lg flex items-center justify-center">
            <Activity size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold font-display text-gray-900 dark:text-white tracking-tight">Project Activity Feed</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-sans mt-0.5">Chronological operations ledger, status edits, and student submissions</p>
          </div>
        </div>

        <button
          onClick={() => fetchLogs(true)}
          disabled={refreshing || loading}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          <span>{refreshing ? 'Syncing...' : 'Sync Activity'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs rounded-lg mb-6">
          {error}
        </div>
      )}

      {/* Filter Control Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-6">
        
        {/* Search Input */}
        <div className="relative md:col-span-5">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400 dark:text-gray-500" />
          <input
            id="activity-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search details, member, or tags..."
            className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg text-xs font-medium text-gray-900 dark:text-white transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:bg-white dark:focus:bg-slate-900"
          />
        </div>

        {/* Action Type Dropdown */}
        <div className="relative md:col-span-3">
          <Filter size={12} className="absolute left-3 top-3 text-gray-400 dark:text-gray-500 pointer-events-none" />
          <select
            id="activity-type-select"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full pl-8 pr-3 py-2 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 transition-all appearance-none cursor-pointer focus:bg-white dark:focus:bg-slate-900"
          >
            <option value="all">All Action Types</option>
            <option value="tasks">Tasks Ops</option>
            <option value="teammates">Teammates Sync</option>
            <option value="comments">Comments & Chats</option>
            <option value="project">Project Ledger</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            <svg className="fill-current h-3 w-3 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
            </svg>
          </div>
        </div>

        {/* Members Dropdown */}
        <div className="relative md:col-span-4">
          <UserIcon size={12} className="absolute left-3 top-3 text-gray-400 dark:text-gray-500 pointer-events-none" />
          <select
            id="activity-member-select"
            value={selectedMember}
            onChange={(e) => setSelectedMember(e.target.value)}
            className="w-full pl-8 pr-3 py-2 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 transition-all appearance-none cursor-pointer focus:bg-white dark:focus:bg-slate-900"
          >
            <option value="all">All Teammates</option>
            {projectMembers.map(member => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            <svg className="fill-current h-3 w-3 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
            </svg>
          </div>
        </div>

      </div>

      {/* Main timeline listing */}
      {loading ? (
        <div className="flex flex-col items-center py-20">
          <div className="h-8 w-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3"></div>
          <p className="text-xs text-gray-500 font-medium font-sans">Retreiving chronological project activity ledger...</p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-gray-200 dark:border-slate-800 rounded-lg bg-gray-50/30 dark:bg-slate-950/20">
          <div className="h-10 w-10 bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-gray-500 rounded-full flex items-center justify-center mx-auto mb-3">
            <Search size={18} />
          </div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">No Matching Activities</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
            We couldn't find any activities matching your selected filters or search terms. Try loosening your criteria.
          </p>
          <button
            onClick={resetFilters}
            className="mt-4 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 border-l border-gray-150 dark:border-slate-800 ml-4 sm:ml-5 space-y-6 py-2">
          {filteredLogs.map((log) => {
            const style = getActionTypeStyle(log.actionType);
            
            // Generate initials for avatar
            const initials = log.userName
              ? log.userName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
              : '??';

            return (
              <div 
                key={log.id} 
                className="relative group transition-all"
              >
                {/* Visual Timeline Circular Node Pin */}
                <div className={`absolute -left-[37px] sm:-left-[45px] top-1.5 h-6 w-6 sm:h-7 sm:w-7 rounded-full border-2 bg-white dark:bg-slate-900 ${style.borderColor} ${style.textColor} flex items-center justify-center shadow-sm z-10 transition-transform group-hover:scale-110`}>
                  {style.icon}
                </div>

                {/* Content Box */}
                <div className="bg-gray-50/50 dark:bg-slate-900/30 border border-gray-150 dark:border-slate-800/80 hover:border-gray-200 dark:hover:border-slate-700 p-4 rounded-xl transition-all shadow-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  
                  <div className="flex gap-3">
                    {/* Compact Profile Circle */}
                    <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-indigo-500 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm font-mono">
                      {initials}
                    </div>

                    <div className="space-y-1">
                      {/* Human details description */}
                      <p className="text-xs text-gray-800 dark:text-gray-200 font-medium leading-relaxed">
                        <span className="font-bold text-gray-900 dark:text-white hover:underline cursor-pointer">{log.userName}</span>
                        {' '}{log.details}
                      </p>

                      {/* Info badging & tags */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full font-mono border ${style.bgColor} ${style.textColor} ${style.borderColor}`}>
                          {style.label}
                        </span>
                        
                        {/* Task identifier anchor tags if relevant */}
                        {log.details.includes('"') && (
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono hidden md:inline">
                            · Action Scope
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Datetime stamp block */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start shrink-0 pt-1 sm:pt-0 pl-11 sm:pl-0 border-t border-gray-100 dark:border-slate-800/50 sm:border-0">
                    <span 
                      className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 font-semibold font-mono flex items-center gap-1 hover:text-indigo-500 transition-colors"
                      title={formatFullDateTime(log.createdAt)}
                    >
                      <Calendar size={11} className="text-gray-400" />
                      {formatRelativeTime(log.createdAt)}
                    </span>
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono mt-0.5 hidden sm:inline">
                      {new Date(log.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
