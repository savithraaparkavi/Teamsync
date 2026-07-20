import React, { useState, useEffect } from 'react';
import { Task, Project, User, ColumnId, DeadlineRisk } from '../types';
import { api } from '../lib/api';
import { 
  Plus, Calendar, CheckSquare, MessageSquare, Search, Filter, AlertTriangle, 
  Tag, Shield, ArrowRight, UserPlus, FileText, X
} from 'lucide-react';
import { getTagStyle, getProjectTags, TagDefinition } from '../lib/tags';
import TagManagerModal from './TagManagerModal';

interface KanbanBoardProps {
  project: Project & { userRole: string };
  users: User[];
  tasks: Task[];
  onRefreshTasks: () => void;
  onOpenTaskDetails: (taskId: string) => void;
  mentorRisks: DeadlineRisk[]; // Passed from compute or separate API
}

const COLUMNS: { id: ColumnId; title: string; color: string }[] = [
  { id: 'todo', title: 'To Do', color: 'border-t-2 border-t-gray-400 dark:border-t-slate-600 bg-gray-50/40 dark:bg-slate-900/20' },
  { id: 'inprogress', title: 'In Progress', color: 'border-t-2 border-t-indigo-500 dark:border-t-indigo-400 bg-indigo-50/5 dark:bg-indigo-950/5' },
  { id: 'review', title: 'Under Review', color: 'border-t-2 border-t-amber-500 bg-amber-50/5 dark:bg-amber-950/5' },
  { id: 'done', title: 'Done', color: 'border-t-2 border-t-emerald-500 bg-emerald-50/5 dark:bg-emerald-950/5' },
];

export default function KanbanBoard({
  project,
  users,
  tasks,
  onRefreshTasks,
  onOpenTaskDetails,
  mentorRisks
}: KanbanBoardProps) {
  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedLabel, setSelectedLabel] = useState<string>('all');
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [tagsUpdated, setTagsUpdated] = useState(0);

  // New task creation
  const [activeNewTaskColumn, setActiveNewTaskColumn] = useState<ColumnId | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskLabels, setNewTaskLabels] = useState('');

  // Drag and drop state
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);

  const isReadOnly = project.userRole === 'mentor';

  // Gather all unique labels/tags from active project tasks for filtering dropdown
  const allLabels = Array.from(
    new Set(tasks.flatMap(t => t.labels || []))
  );

  // Filter tasks based on filters selected
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (task.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAssignee = selectedAssignee === 'all' || task.assignees.includes(selectedAssignee);
    const matchesPriority = selectedPriority === 'all' || task.priority === selectedPriority;
    const matchesLabel = selectedLabel === 'all' || task.labels.includes(selectedLabel);

    return matchesSearch && matchesAssignee && matchesPriority && matchesLabel;
  });

  const handleCreateTask = async (e: React.FormEvent, columnId: ColumnId) => {
    e.preventDefault();
    if (isReadOnly) return;
    if (!newTaskTitle.trim()) return;

    try {
      const labelsArray = newTaskLabels
        .split(',')
        .map(l => l.trim())
        .filter(l => l.length > 0);

      const payload = {
        columnId,
        title: newTaskTitle,
        description: newTaskDesc,
        due_date: newTaskDueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // defaults to 1 week from now
        priority: newTaskPriority,
        labels: labelsArray,
        assignees: newTaskAssignee ? [newTaskAssignee] : []
      };

      await api.post(`/projects/${project.id}/tasks`, payload);
      
      // Reset State
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskDueDate('');
      setNewTaskAssignee('');
      setNewTaskLabels('');
      setNewTaskPriority('medium');
      setActiveNewTaskColumn(null);
      
      onRefreshTasks();
    } catch (err) {
      console.error('Failed to create task:', err);
    }
  };

  // HTML5 Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    if (isReadOnly) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, columnId: ColumnId) => {
    if (isReadOnly) return;
    e.preventDefault();
    setDragOverColumn(columnId);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, targetColumnId: ColumnId) => {
    if (isReadOnly) return;
    e.preventDefault();
    setDragOverColumn(null);

    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;

    // Find task being dragged to make sure it's valid
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.columnId === targetColumnId) return;

    // Optimistic update of local UI tasks
    const updatedTasks = tasks.map(t => {
      if (t.id === taskId) {
        return { ...t, columnId: targetColumnId };
      }
      return t;
    });

    try {
      // Call server to persist move: position 0 for simplicity, server auto-places at bottom
      await api.post(`/projects/${project.id}/tasks/${taskId}/move`, {
        columnId: targetColumnId,
        position: 0
      });
      onRefreshTasks();
    } catch (err) {
      console.error('Failed to drag and drop move task:', err);
      onRefreshTasks(); // Rollback local state
    }
  };

  // Format Date for Card
  const formatCardDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date();
    const isOverdue = d.getTime() < today.getTime() && d.toDateString() !== today.toDateString();
    
    return {
      text: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      isOverdue
    };
  };

  return (
    <div id="board-container" className="space-y-6">
      
      {/* Mentor Banner */}
      {isReadOnly && (
        <div id="mentor-readonly-banner" className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 flex items-center gap-3 animate-fade-in">
          <Shield size={24} className="text-amber-600 dark:text-amber-400 shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Mentor / Instructor Board View (Read-Only)
            </h4>
            <p className="text-xs text-amber-600 dark:text-amber-400">
              You are evaluating this team as faculty. Interactive edits (add, edit, dragging task cards) are disabled, but you can view full task details, checklists, and threaded comments.
            </p>
          </div>
        </div>
      )}

      {/* Toolbar: Search & Filters */}
      <div id="board-toolbar" className="flex flex-col md:flex-row gap-4 items-stretch justify-between bg-white dark:bg-slate-900 p-4 rounded-xl border border-gray-200 dark:border-slate-800 transition-colors">
        
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-3 text-gray-400" />
          <input
            id="task-search-input"
            type="text"
            placeholder="Search tasks by title or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 dark:border-slate-800 rounded-lg bg-gray-50/50 dark:bg-slate-950 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer p-0.5 hover:bg-gray-200 dark:hover:bg-slate-800 rounded-full transition-colors"
              title="Clear Search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Filter select list */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Assignee Filter */}
          <div className="flex items-center gap-1 bg-gray-50 dark:bg-slate-950 border border-gray-300 dark:border-slate-800 px-2.5 py-1.5 rounded-lg">
            <Filter size={12} className="text-gray-400" />
            <select
              id="filter-assignee"
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              className="text-xs bg-transparent border-none text-gray-700 dark:text-gray-300 focus:outline-none"
            >
              <option value="all">All Teammates</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div className="flex items-center gap-1 bg-gray-50 dark:bg-slate-950 border border-gray-300 dark:border-slate-800 px-2.5 py-1.5 rounded-lg">
            <Tag size={12} className="text-gray-400" />
            <select
              id="filter-priority"
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="text-xs bg-transparent border-none text-gray-700 dark:text-gray-300 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">🔥 High</option>
              <option value="medium">⚡ Medium</option>
              <option value="low">🌱 Low</option>
            </select>
          </div>

          {/* Label Filter */}
          <div className="flex items-center gap-1 bg-gray-50 dark:bg-slate-950 border border-gray-300 dark:border-slate-800 px-2.5 py-1.5 rounded-lg">
            <Tag size={12} className="text-gray-400" />
            <select
              id="filter-label"
              value={selectedLabel}
              onChange={(e) => setSelectedLabel(e.target.value)}
              className="text-xs bg-transparent border-none text-gray-700 dark:text-gray-300 focus:outline-none"
            >
              <option value="all">All Labels</option>
              {allLabels.map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          {/* Manage Tags Button */}
          <button
            type="button"
            onClick={() => setIsTagModalOpen(true)}
            className="flex items-center gap-1.5 bg-gray-50 dark:bg-slate-950 hover:bg-gray-100 dark:hover:bg-slate-800 border border-gray-300 dark:border-slate-800 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 transition-all cursor-pointer"
            title="Manage and configure tag colors"
          >
            <Tag size={12} className="text-indigo-500" />
            <span>Configure Tags</span>
          </button>

          {/* Reset Filters */}
          {(searchTerm || selectedAssignee !== 'all' || selectedPriority !== 'all' || selectedLabel !== 'all') && (
            <button
              id="reset-filters-btn"
              onClick={() => {
                setSearchTerm('');
                setSelectedAssignee('all');
                setSelectedPriority('all');
                setSelectedLabel('all');
              }}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline px-2 cursor-pointer"
            >
              Reset Filters
            </button>
          )}

        </div>
      </div>

      {/* Tag filter chips row */}
      <div id="tag-filter-row" className="flex flex-wrap items-center gap-1.5 bg-gray-50/40 dark:bg-slate-900/10 p-3 rounded-xl border border-gray-200/50 dark:border-slate-800/50 transition-colors">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mr-1">Filter Board by Tag:</span>
        <button
          onClick={() => setSelectedLabel('all')}
          className={`px-2.5 py-1 text-xs rounded-full border transition-all cursor-pointer font-bold ${
            selectedLabel === 'all'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-slate-800 hover:bg-gray-100 dark:hover:bg-slate-800'
          }`}
        >
          All Tags
        </button>
        {getProjectTags(project.id).map(tag => {
          const style = getTagStyle(tag.name, project.id);
          const isSelected = selectedLabel === tag.name;
          return (
            <button
              key={tag.name}
              onClick={() => setSelectedLabel(isSelected ? 'all' : tag.name)}
              className={`px-2.5 py-1 text-xs rounded-full border transition-all cursor-pointer font-bold flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : `${style.bg} ${style.text} ${style.border} hover:opacity-85`
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : style.dot}`} />
              <span>{tag.name}</span>
            </button>
          );
        })}
      </div>

      {/* Kanban Grid */}
      <div id="board-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter(t => t.columnId === col.id);

          return (
            <div
              key={col.id}
              id={`column-${col.id}`}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`rounded-xl border border-gray-200 dark:border-slate-800/80 p-4 transition-all flex flex-col min-h-[500px] shadow-sm ${col.color} ${
                dragOverColumn === col.id ? 'drag-over scale-[1.01] bg-indigo-50/10' : ''
              }`}
            >
              {/* Column Header */}
              <div className="flex justify-between items-center mb-4 pb-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-semibold text-sm text-gray-900 dark:text-white">
                    {col.title}
                  </h3>
                  <span className="text-[11px] bg-gray-200 dark:bg-slate-800 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full font-bold">
                    {colTasks.length}
                  </span>
                </div>
                
                {!isReadOnly && (
                  <button
                    id={`add-task-btn-${col.id}`}
                    onClick={() => setActiveNewTaskColumn(activeNewTaskColumn === col.id ? null : col.id)}
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Add task to column"
                  >
                    <Plus size={16} />
                  </button>
                )}
              </div>

              {/* Add New Task Form inline */}
              {activeNewTaskColumn === col.id && (
                <form
                  onSubmit={(e) => handleCreateTask(e, col.id)}
                  className="bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-800 p-4 rounded-xl shadow-md mb-4 space-y-3 animate-fade-in"
                >
                  <input
                    id="new-task-title-input"
                    type="text"
                    required
                    placeholder="Task title..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="w-full text-xs font-semibold px-2.5 py-1.5 border border-gray-200 dark:border-slate-800 rounded bg-transparent text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <textarea
                    placeholder="Description (optional)..."
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    rows={2}
                    className="w-full text-[11px] px-2.5 py-1.5 border border-gray-200 dark:border-slate-800 rounded bg-transparent text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                  />
                  
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">PRIORITY</label>
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value as any)}
                        className="w-full border border-gray-200 dark:border-slate-800 rounded px-1.5 py-1 dark:bg-slate-900 text-gray-700 dark:text-gray-300 focus:outline-none"
                      >
                        <option value="low">🌱 Low</option>
                        <option value="medium">⚡ Medium</option>
                        <option value="high">🔥 High</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">DUE DATE</label>
                      <input
                        type="date"
                        value={newTaskDueDate}
                        onChange={(e) => setNewTaskDueDate(e.target.value)}
                        className="w-full border border-gray-200 dark:border-slate-800 rounded px-1 py-0.5 dark:bg-slate-900 text-gray-700 dark:text-gray-300 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">ASSIGNEE</label>
                      <select
                        value={newTaskAssignee}
                        onChange={(e) => setNewTaskAssignee(e.target.value)}
                        className="w-full border border-gray-200 dark:border-slate-800 rounded px-1.5 py-1 dark:bg-slate-900 text-gray-700 dark:text-gray-300 focus:outline-none"
                      >
                        <option value="">Unassigned</option>
                        {users.map(u => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">TAGS (COMMA-SEP OR CLICK BELOW)</label>
                      <input
                        type="text"
                        placeholder="Backend, Frontend"
                        value={newTaskLabels}
                        onChange={(e) => setNewTaskLabels(e.target.value)}
                        className="w-full border border-gray-200 dark:border-slate-800 rounded px-2 py-0.5 dark:bg-slate-900 text-gray-700 dark:text-gray-300 focus:outline-none mb-1 text-[11px]"
                      />
                      <div className="flex flex-wrap gap-1 max-h-[48px] overflow-y-auto mt-1">
                        {getProjectTags(project.id).map(tag => {
                          const style = getTagStyle(tag.name, project.id);
                          const activeLabels = newTaskLabels.split(',').map(l => l.trim().toLowerCase());
                          const isSelected = activeLabels.includes(tag.name.toLowerCase());
                          return (
                            <button
                              key={tag.name}
                              type="button"
                              onClick={() => {
                                const labelsArray = newTaskLabels.split(',').map(l => l.trim()).filter(l => l.length > 0);
                                const isAlreadyAdded = labelsArray.some(l => l.toLowerCase() === tag.name.toLowerCase());
                                let updated;
                                if (isAlreadyAdded) {
                                  updated = labelsArray.filter(l => l.toLowerCase() !== tag.name.toLowerCase());
                                } else {
                                  updated = [...labelsArray, tag.name];
                                }
                                setNewTaskLabels(updated.join(', '));
                              }}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border transition-all cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : `${style.bg} ${style.text} ${style.border} opacity-70 hover:opacity-100`
                              }`}
                            >
                              <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-white' : style.dot}`} />
                              <span>{tag.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveNewTaskColumn(null)}
                      className="px-2.5 py-1 text-[10px] border border-gray-300 dark:border-slate-800 rounded font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      id="save-task-btn"
                      type="submit"
                      className="px-2.5 py-1 text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold"
                    >
                      Save Task
                    </button>
                  </div>
                </form>
              )}

              {/* Cards Wrapper */}
              <div id={`cards-list-${col.id}`} className="space-y-3 flex-1 overflow-y-auto max-h-[600px] pr-1 pb-4">
                {colTasks.length === 0 ? (
                  <div className="h-24 flex items-center justify-center text-xs text-gray-400 border border-dashed border-gray-200 dark:border-slate-800/60 rounded-xl italic">
                    No cards here.
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const dateInfo = formatCardDate(task.due_date);
                    
                    // Check if task has a calculated risk
                    const calculatedRisk = mentorRisks.find(r => r.taskId === task.id);
                    
                    // Priority style
                    const prioColors = {
                      high: 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400',
                      medium: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
                      low: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
                    };

                    const blockedByList = (task.dependencies || [])
                      .map(depId => tasks.find(t => t.id === depId))
                      .filter((t): t is Task => !!t && t.columnId !== 'done');
                    const isBlocked = blockedByList.length > 0;

                    return (
                      <div
                        key={task.id}
                        id={`task-card-${task.id}`}
                        draggable={!isReadOnly}
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onClick={() => onOpenTaskDetails(task.id)}
                        className={`bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800/80 rounded-lg p-3.5 hover:border-indigo-500 dark:hover:border-indigo-400 shadow-sm hover:shadow-md cursor-pointer transition-all active:scale-[0.99] group relative ${
                          isBlocked ? 'border-l-4 border-l-amber-500' : ''
                        }`}
                      >
                        
                        {/* Tags & Priority Row */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${prioColors[task.priority]}`}>
                              {task.priority}
                            </span>
                            {isBlocked && (
                              <span 
                                className="bg-amber-100 dark:bg-amber-950/30 text-amber-800 dark:text-amber-400 text-[9px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0 border border-amber-200/50 dark:border-amber-900/40"
                                title={`BLOCKED: Requires ${blockedByList.map(b => b.title).join(', ')}`}
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                <span>BLOCKED</span>
                              </span>
                            )}
                          </div>

                          {/* Risk indicator triangles */}
                          {calculatedRisk && calculatedRisk.riskLevel !== 'low' && (
                            <span 
                              className={`text-[9px] font-semibold px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0 ${
                                calculatedRisk.riskLevel === 'high' 
                                  ? 'bg-rose-500 text-white animate-pulse' 
                                  : 'bg-amber-500 text-white'
                              }`}
                              title={`DEADLINE RISK: ${calculatedRisk.reason}`}
                            >
                              <AlertTriangle size={10} />
                              <span>{calculatedRisk.riskLevel === 'high' ? 'HIGH RISK' : 'RISK'}</span>
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <h4 className="text-xs font-bold text-gray-900 dark:text-white tracking-tight leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {task.title}
                        </h4>

                        {/* Description (truncated) */}
                        {task.description && (
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-1 leading-relaxed">
                            {task.description}
                          </p>
                        )}

                        {/* Pre-requisite Dependencies list inside Card */}
                        {task.dependencies && task.dependencies.length > 0 && (
                          <div className="flex items-center gap-1 mt-2 text-[9px] text-gray-500 dark:text-gray-400 bg-gray-50/50 dark:bg-slate-950/20 px-1.5 py-0.5 rounded border border-gray-100 dark:border-slate-800/40">
                            <span className="font-extrabold uppercase text-[8px] text-gray-400 tracking-wider shrink-0">Pre-reqs:</span>
                            <div className="flex flex-wrap gap-1 min-w-0">
                              {task.dependencies.map(depId => {
                                const depTask = tasks.find(t => t.id === depId);
                                if (!depTask) return null;
                                const isDone = depTask.columnId === 'done';
                                return (
                                  <span 
                                    key={depId} 
                                    className={`px-1 py-0.2 rounded font-semibold truncate max-w-[100px] inline-flex items-center gap-0.5 ${
                                      isDone 
                                        ? 'text-emerald-600 dark:text-emerald-400 line-through opacity-70' 
                                        : 'text-amber-700 dark:text-amber-400 font-bold'
                                    }`}
                                    title={`${depTask.title} (${isDone ? 'Completed' : 'Blocked'})`}
                                  >
                                    {isDone ? '✓' : '•'} {depTask.title}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Labels / Tags chips */}
                        {task.labels && task.labels.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {task.labels.map(label => {
                              const style = getTagStyle(label, project.id);
                              return (
                                <span 
                                  key={label} 
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 ${style.bg} ${style.text} ${style.border}`}
                                >
                                  <span className={`h-1 w-1 rounded-full ${style.dot}`} />
                                  <span>{label}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {/* Divider */}
                        <div className="border-t border-gray-100 dark:border-slate-800/60 my-2.5 pt-2.5 flex items-center justify-between gap-2">
                          
                          {/* Due Date Indicator */}
                          <div className="flex items-center gap-1">
                            <Calendar size={11} className={dateInfo.isOverdue ? 'text-rose-500' : 'text-gray-400'} />
                            <span className={`text-[10px] font-semibold ${
                              dateInfo.isOverdue 
                                ? 'text-rose-600 dark:text-rose-400 font-bold' 
                                : 'text-gray-500 dark:text-gray-400'
                            }`}>
                              {dateInfo.text}
                            </span>
                          </div>

                          {/* Stats and Assignees avatars */}
                          <div className="flex items-center gap-3 shrink-0">
                            
                            {/* Subtasks Progress */}
                            <div className="flex items-center gap-0.5 text-gray-400" title="Checklist progress">
                              <CheckSquare size={11} />
                              <span className="text-[10px] font-semibold">
                                {task.columnId === 'done' ? '100%' : 'Details'}
                              </span>
                            </div>

                            {/* Assignee Avatars Overlapping Pile */}
                            <div className="flex -space-x-1.5 overflow-hidden">
                              {task.assignees.map(assigneeId => {
                                const matchedUser = users.find(u => u.id === assigneeId);
                                if (!matchedUser) return null;

                                return (
                                  <div
                                    key={assigneeId}
                                    className="h-5.5 w-5.5 rounded-full border border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                                    style={{ backgroundColor: matchedUser.avatarColor }}
                                    title={matchedUser.name}
                                  >
                                    {matchedUser.name[0].toUpperCase()}
                                  </div>
                                );
                              })}

                              {task.assignees.length === 0 && (
                                <div className="h-5.5 w-5.5 rounded-full border border-dashed border-gray-300 dark:border-slate-700 flex items-center justify-center text-[9px] text-gray-400" title="Unassigned">
                                  ?
                                </div>
                              )}
                            </div>

                          </div>

                        </div>

                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TagManagerModal
        projectId={project.id}
        isOpen={isTagModalOpen}
        onClose={() => setIsTagModalOpen(false)}
        onRefreshTags={() => setTagsUpdated(p => p + 1)}
      />
    </div>
  );
}
