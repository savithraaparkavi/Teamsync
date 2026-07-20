import React, { useState, useEffect, useRef } from 'react';
import { Task, Subtask, Comment, User, ColumnId } from '../types';
import { api } from '../lib/api';
import { 
  X, Calendar, CheckSquare, MessageSquare, AlertTriangle, Tag, Trash2, Plus, 
  Send, CornerDownRight, Paperclip, ExternalLink, UserPlus, FileText, Check
} from 'lucide-react';
import { getTagStyle, getProjectTags, TagDefinition } from '../lib/tags';
import TagManagerModal from './TagManagerModal';

interface TaskDetailsModalProps {
  taskId: string;
  projectId: string;
  userRole: string;
  projectMembers: (User & { projectRole: string })[];
  onClose: () => void;
  onRefreshBoard: () => void;
}

const wouldCreateCycle = (taskId: string, depId: string, allTasks: Task[]): boolean => {
  if (depId === taskId) return true;
  const visited = new Set<string>();
  const queue: string[] = [depId];
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    
    const currentTask = allTasks.find(t => t.id === currentId);
    if (currentTask && currentTask.dependencies) {
      queue.push(...currentTask.dependencies);
    }
  }
  return false;
};

export default function TaskDetailsModal({
  taskId,
  projectId,
  userRole,
  projectMembers,
  onClose,
  onRefreshBoard
}: TaskDetailsModalProps) {
  const [task, setTask] = useState<Task | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [allProjectTasks, setAllProjectTasks] = useState<Task[]>([]);
  
  // Input fields for editing
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [columnId, setColumnId] = useState<ColumnId>('todo');
  const [labels, setLabels] = useState('');
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [tagsUpdated, setTagsUpdated] = useState(0);
  const [customTagInput, setCustomTagInput] = useState('');

  const handleRemoveLabel = async (labelToRemove: string) => {
    if (isReadOnly || !task) return;
    const currentLabels = task.labels || [];
    const newLabels = currentLabels.filter(l => l !== labelToRemove);
    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        labels: newLabels
      });
      setTask(updated);
      setLabels(newLabels.join(', '));
      onRefreshBoard();
    } catch (err) {
      console.error('Error removing label:', err);
    }
  };

  const handleToggleLabel = async (labelName: string) => {
    if (isReadOnly || !task) return;
    const currentLabels = task.labels || [];
    const isAssigned = currentLabels.includes(labelName);
    const newLabels = isAssigned
      ? currentLabels.filter(l => l !== labelName)
      : [...currentLabels, labelName];

    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        labels: newLabels
      });
      setTask(updated);
      setLabels(newLabels.join(', '));
      onRefreshBoard();
    } catch (err) {
      console.error('Error toggling label:', err);
    }
  };

  const handleAddCustomLabel = async () => {
    if (isReadOnly || !task || !customTagInput.trim()) return;
    const labelToAdd = customTagInput.trim();
    const currentLabels = task.labels || [];
    
    if (currentLabels.includes(labelToAdd)) {
      setCustomTagInput('');
      return;
    }

    const newLabels = [...currentLabels, labelToAdd];
    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        labels: newLabels
      });
      setTask(updated);
      setLabels(newLabels.join(', '));
      setCustomTagInput('');
      onRefreshBoard();
    } catch (err) {
      console.error('Error adding custom label:', err);
    }
  };

  // Checklist adding
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  // Comment adding & threads
  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | undefined>(undefined);
  const [mentionSearch, setMentionSearch] = useState('');
  const [showMentionSuggestions, setShowMentionSuggestions] = useState(false);

  // Attachment adding
  const [showAddAttachment, setShowAddAttachment] = useState(false);
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const isReadOnly = userRole === 'mentor';
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  // Load Full Details
  const loadTaskDetails = async () => {
    try {
      // Find the task in project tasks
      const allTasks = await api.get<Task[]>(`/projects/${projectId}/tasks`);
      setAllProjectTasks(allTasks);
      const matched = allTasks.find(t => t.id === taskId);
      if (matched) {
        setTask(matched);
        setTitle(matched.title);
        setDescription(matched.description || '');
        setPriority(matched.priority);
        setDueDate(matched.due_date ? matched.due_date.substring(0, 10) : '');
        setColumnId(matched.columnId);
        setLabels(matched.labels ? matched.labels.join(', ') : '');
      }

      // Fetch Subtasks
      const subData = await api.get<Subtask[]>(`/tasks/${taskId}/subtasks`);
      setSubtasks(subData);

      // Fetch Comments
      const commentData = await api.get<Comment[]>(`/tasks/${taskId}/comments`);
      setComments(commentData);
    } catch (err) {
      console.error('Error loading task details:', err);
    }
  };

  const handleAddDependency = async (depId: string) => {
    if (isReadOnly || !task) return;
    const currentDeps = task.dependencies || [];
    if (currentDeps.includes(depId)) return;
    if (wouldCreateCycle(task.id, depId, allProjectTasks)) {
      alert("Cannot add this dependency: doing so would create a circular dependency!");
      return;
    }
    const updatedDeps = [...currentDeps, depId];
    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        dependencies: updatedDeps
      });
      setTask(updated);
      const allTasks = await api.get<Task[]>(`/projects/${projectId}/tasks`);
      setAllProjectTasks(allTasks);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveDependency = async (depId: string) => {
    if (isReadOnly || !task) return;
    const currentDeps = task.dependencies || [];
    const updatedDeps = currentDeps.filter(id => id !== depId);
    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        dependencies: updatedDeps
      });
      setTask(updated);
      const allTasks = await api.get<Task[]>(`/projects/${projectId}/tasks`);
      setAllProjectTasks(allTasks);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadTaskDetails();

    // Setup socket listners for live comments or checklist changes
    const handleCommentAdded = (payload: any) => {
      if (payload.taskId === taskId) {
        setComments(prev => {
          if (prev.some(c => c.id === payload.comment.id)) return prev;
          return [...prev, payload.comment];
        });
      }
    };

    const handleBoardUpdated = () => {
      // Refetch if anyone edited the task details externally
      loadTaskDetails();
    };

    // Note: sockets are handled at the root App.tsx level, but polling can act as fallback
    const interval = setInterval(loadTaskDetails, 6000); // 6s fast poll fallback for open modal details

    return () => clearInterval(interval);
  }, [taskId]);

  const handleSaveChanges = async () => {
    if (isReadOnly || !task) return;

    try {
      const labelsArray = labels
        .split(',')
        .map(l => l.trim())
        .filter(l => l.length > 0);

      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        title,
        description,
        priority,
        due_date: new Date(dueDate).toISOString(),
        columnId,
        labels: labelsArray
      });

      setTask(updated);
      setIsEditing(false);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  // Assignee Management
  const handleToggleAssignee = async (memberId: string) => {
    if (isReadOnly || !task) return;

    const exists = task.assignees.includes(memberId);
    let updatedAssignees = [];
    if (exists) {
      updatedAssignees = task.assignees.filter(id => id !== memberId);
    } else {
      updatedAssignees = [...task.assignees, memberId];
    }

    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        assignees: updatedAssignees
      });
      setTask(updated);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  // Subtasks actions
  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !newSubtaskTitle.trim()) return;

    try {
      const newItem = await api.post<Subtask>(`/tasks/${taskId}/subtasks`, {
        title: newSubtaskTitle
      });
      setSubtasks([...subtasks, newItem]);
      setNewSubtaskTitle('');
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSubtask = async (sub: Subtask) => {
    if (isReadOnly) return;

    try {
      const updated = await api.put<Subtask>(`/subtasks/${sub.id}`, {
        isCompleted: !sub.isCompleted
      });
      setSubtasks(subtasks.map(s => s.id === sub.id ? updated : s));
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteSubtask = async (subId: string) => {
    if (isReadOnly) return;

    try {
      await api.delete(`/subtasks/${subId}`);
      setSubtasks(subtasks.filter(s => s.id !== subId));
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  // Add Comment with threaded replies
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    try {
      const added = await api.post<Comment>(`/projects/${projectId}/tasks/${taskId}/comments`, {
        content: newCommentText,
        parentCommentId: replyingToCommentId
      });
      
      setComments([...comments, added]);
      setNewCommentText('');
      setReplyingToCommentId(undefined);
    } catch (err) {
      console.error(err);
    }
  };

  // Mention Suggestions triggers
  const handleCommentTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setNewCommentText(text);

    // Look for "@" trigger at current typing cursor position
    const words = text.split(/\s/);
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith('@')) {
      setMentionSearch(lastWord.substring(1));
      setShowMentionSuggestions(true);
    } else {
      setShowMentionSuggestions(false);
    }
  };

  const handleInsertMention = (member: User) => {
    const words = newCommentText.split(/\s/);
    words.pop(); // remove last typed "@word"
    const appendedText = [...words, `@${member.name} `].join(' ');
    setNewCommentText(appendedText);
    setShowMentionSuggestions(false);
    commentInputRef.current?.focus();
  };

  // Attachments Actions
  const handleAddAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !task || !attachmentName.trim() || !attachmentUrl.trim()) return;

    const newAttach = {
      id: 'at-' + Math.random().toString(36).substring(2, 9),
      name: attachmentName,
      url: attachmentUrl.startsWith('http') ? attachmentUrl : `https://${attachmentUrl}`,
      createdAt: new Date().toISOString()
    };

    const currentAttachments = task.attachments || [];
    const updatedAttachments = [...currentAttachments, newAttach];

    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        attachments: updatedAttachments
      });
      setTask(updated);
      setAttachmentName('');
      setAttachmentUrl('');
      setShowAddAttachment(false);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAttachment = async (attachId: string) => {
    if (isReadOnly || !task) return;

    const currentAttachments = task.attachments || [];
    const updatedAttachments = currentAttachments.filter(a => a.id !== attachId);

    try {
      const updated = await api.put<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        attachments: updatedAttachments
      });
      setTask(updated);
      onRefreshBoard();
    } catch (err) {
      console.error(err);
    }
  };

  // Delete Entire Task Card
  const handleDeleteTaskCard = async () => {
    if (isReadOnly) return;
    if (window.confirm('Are you sure you want to delete this task card? This is irreversible.')) {
      try {
        await api.delete(`/projects/${projectId}/tasks/${taskId}`);
        onRefreshBoard();
        onClose();
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (!task) {
    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl flex flex-col items-center">
          <div className="h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2"></div>
          <span className="text-xs text-gray-500">Loading details...</span>
        </div>
      </div>
    );
  }

  // Filter project members for mentions suggestion list
  const filteredMentionSuggestions = projectMembers.filter(m => 
    m.name.toLowerCase().includes(mentionSearch.toLowerCase())
  );

  // Group comments for nesting replies
  const rootComments = comments.filter(c => !c.parentCommentId);
  const getCommentReplies = (parentCommentId: string) => 
    comments.filter(c => c.parentCommentId === parentCommentId);

  const blockedByTasks = (task.dependencies || [])
    .map(depId => allProjectTasks.find(t => t.id === depId))
    .filter((t): t is Task => !!t && t.columnId !== 'done');

  const isBlocked = blockedByTasks.length > 0;

  return (
    <div id="task-details-modal-overlay" className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div id="task-details-card" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 w-full max-w-4xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden transition-colors">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-150 dark:border-slate-800 flex justify-between items-center bg-gray-50 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold text-gray-400 font-mono tracking-widest">
              Task Details
            </span>
            <span className="text-gray-300 dark:text-slate-800">|</span>
            <span className="text-xs text-gray-500 font-medium">
              ID: {task.id}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {!isReadOnly && (
              <button
                id="delete-task-btn"
                onClick={handleDeleteTaskCard}
                className="p-1.5 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/20 dark:hover:text-rose-400 rounded-lg text-gray-400 transition-all cursor-pointer"
                title="Delete task card"
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              id="close-modal-btn"
              onClick={onClose}
              className="p-1.5 hover:bg-gray-200 dark:hover:bg-slate-800 rounded-lg text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body: Two Column layout */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Column 1 & 2: Primary Content */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Blocker Alert Banner */}
            {isBlocked && (
              <div id="task-dependency-blocked-banner" className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 p-4 rounded-xl flex items-start gap-3 text-xs animate-fade-in">
                <AlertTriangle className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={16} />
                <div>
                  <h4 className="font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider text-[10px] mb-1">Pre-requisite Blocker Alert</h4>
                  <p className="text-amber-700 dark:text-amber-400">This task is currently marked as blocked because the following pre-requisite tasks have not been completed:</p>
                  <ul className="list-disc pl-4 mt-1.5 space-y-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {blockedByTasks.map(dep => (
                      <li key={dep.id}>
                        {dep.title} (currently <span className="underline capitalize">{dep.columnId === 'inprogress' ? 'in progress' : dep.columnId === 'review' ? 'under review' : 'to do'}</span>)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            
            {/* Title & Desc Editable Block */}
            {isEditing && !isReadOnly ? (
              <div className="space-y-4 bg-gray-50 dark:bg-slate-950 p-4 rounded-xl border border-gray-200 dark:border-slate-800">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block mb-1">Task Title</label>
                  <input
                    id="edit-task-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full text-sm font-bold px-3 py-2 border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block mb-1">Details & Scope Description</label>
                  <textarea
                    id="edit-task-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    className="w-full text-xs px-3 py-2 border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none resize-none"
                    placeholder="Provide details, deliverables, or checklist specs..."
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      // reset input values
                      setTitle(task.title);
                      setDescription(task.description || '');
                    }}
                    className="px-3 py-1.5 border border-gray-300 dark:border-slate-800 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    id="edit-task-save-btn"
                    onClick={handleSaveChanges}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                  >
                    Save Details
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-xl font-bold font-display text-gray-900 dark:text-white tracking-tight">
                    {task.title}
                  </h2>
                  {!isReadOnly && (
                    <button
                      id="edit-task-toggle-btn"
                      onClick={() => setIsEditing(true)}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer shrink-0"
                    >
                      Edit details
                    </button>
                  )}
                </div>
                {task.description ? (
                  <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {task.description}
                  </p>
                ) : (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic">
                    No description specified. Click Edit details to provide task scope.
                  </p>
                )}
              </div>
            )}

            {/* Checklist / Subtasks Section */}
            <div id="task-checklist-section" className="space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-2">
                <h3 className="font-display font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <CheckSquare size={16} className="text-indigo-600" />
                  <span>Deliverables Checklist</span>
                </h3>
                <span className="text-xs font-semibold text-gray-400 font-mono">
                  {subtasks.filter(s => s.isCompleted).length}/{subtasks.length} Done
                </span>
              </div>

              {/* Checklist list */}
              <div className="space-y-2">
                {subtasks.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic pl-1">
                    No deliverables defined yet. Add checklist items below to tracking progress.
                  </p>
                ) : (
                  subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 p-2 hover:bg-gray-50 dark:hover:bg-slate-800/40 rounded-lg group transition-colors"
                    >
                      <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          disabled={isReadOnly}
                          checked={sub.isCompleted}
                          onChange={() => handleToggleSubtask(sub)}
                          className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 disabled:opacity-50"
                        />
                        <span className={`text-xs text-gray-700 dark:text-gray-300 truncate ${
                          sub.isCompleted ? 'line-through text-gray-400 dark:text-gray-500 font-normal' : 'font-medium'
                        }`}>
                          {sub.title}
                        </span>
                      </label>

                      {!isReadOnly && (
                        <button
                          onClick={() => handleDeleteSubtask(sub.id)}
                          className="text-gray-400 hover:text-rose-600 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Delete deliverable"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Add checklist input */}
              {!isReadOnly && (
                <form onSubmit={handleAddSubtask} className="flex gap-2">
                  <input
                    id="new-subtask-title"
                    type="text"
                    required
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    placeholder="Add a new deliverable checklist item..."
                    className="flex-1 px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-800 rounded-lg bg-transparent text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    id="add-subtask-submit"
                    type="submit"
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </form>
              )}
            </div>

            {/* File Attachments Section */}
            <div id="task-attachments-section" className="space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-2">
                <h3 className="font-display font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <Paperclip size={16} className="text-indigo-600" />
                  <span>Reference Attachments</span>
                </h3>
                {!isReadOnly && (
                  <button
                    id="add-attachment-toggle"
                    onClick={() => setShowAddAttachment(!showAddAttachment)}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {showAddAttachment ? 'Cancel' : 'Add link'}
                  </button>
                )}
              </div>

              {/* Add Attachment form inline */}
              {showAddAttachment && (
                <form onSubmit={handleAddAttachment} className="bg-gray-50 dark:bg-slate-950 p-4 border border-gray-200 dark:border-slate-800 rounded-xl space-y-3 animate-fade-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">RESOURCE NAME</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Figma wireframe / API Draft Doc"
                        value={attachmentName}
                        onChange={(e) => setAttachmentName(e.target.value)}
                        className="w-full border border-gray-300 dark:border-slate-800 rounded px-2.5 py-1.5 bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 block mb-0.5">URL / CLOUD LINK</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. drive.google.com/... or figma.com/..."
                        value={attachmentUrl}
                        onChange={(e) => setAttachmentUrl(e.target.value)}
                        className="w-full border border-gray-300 dark:border-slate-800 rounded px-2.5 py-1.5 bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold"
                    >
                      Attach Resource
                    </button>
                  </div>
                </form>
              )}

              {/* Attachments List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(!task.attachments || task.attachments.length === 0) ? (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic pl-1 sm:col-span-2">
                    No files or links attached yet. Perfect place to store Google Drive links or Github repos!
                  </p>
                ) : (
                  task.attachments.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 p-3 border border-gray-200 dark:border-slate-800 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-800/40 group transition-colors"
                    >
                      <a
                        href={file.url}
                        target="_blank"
                        referrerPolicy="no-referrer"
                        className="flex items-center gap-2.5 min-w-0 flex-1 hover:text-indigo-600 dark:hover:text-indigo-400"
                      >
                        <FileText size={16} className="text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate leading-snug">
                            {file.name}
                          </p>
                          <span className="text-[10px] text-gray-400 truncate flex items-center gap-0.5 mt-0.5">
                            <span>Open URL</span>
                            <ExternalLink size={8} />
                          </span>
                        </div>
                      </a>

                      {!isReadOnly && (
                        <button
                          onClick={() => handleDeleteAttachment(file.id)}
                          className="text-gray-400 hover:text-rose-600 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Remove attachment"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Comments & Discussion Threaded Section */}
            <div id="task-comments-section" className="space-y-4 pt-4 border-t border-gray-150 dark:border-slate-800">
              <h3 className="font-display font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <MessageSquare size={16} className="text-indigo-600" />
                <span>Threaded Discussion</span>
              </h3>

              {/* Add Comment input */}
              <form onSubmit={handleAddComment} className="space-y-2 relative">
                {replyingToCommentId && (
                  <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/40 border-l-4 border-indigo-500 p-2 rounded text-xs text-indigo-700 dark:text-indigo-300">
                    <span>
                      Replying to comment thread...
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyingToCommentId(undefined)}
                      className="text-gray-500 hover:text-gray-700 text-[10px] font-bold"
                    >
                      Cancel reply
                    </button>
                  </div>
                )}

                <div className="relative">
                  <textarea
                    ref={commentInputRef}
                    rows={3}
                    required
                    value={newCommentText}
                    onChange={handleCommentTextChange}
                    placeholder="Write a comment... Type '@' to mention project teammates!"
                    className="w-full px-3 py-2 text-xs border border-gray-300 dark:border-slate-800 rounded-xl bg-transparent text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none pr-10"
                  />
                  <button
                    id="comment-submit-btn"
                    type="submit"
                    className="absolute right-2.5 bottom-2.5 p-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
                    title="Send comment"
                  >
                    <Send size={14} />
                  </button>
                </div>

                {/* Mentions autocomplete panel */}
                {showMentionSuggestions && (
                  <div className="absolute left-0 bottom-full mb-1 w-64 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-2xl py-1.5 z-50">
                    <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-slate-800/60 mb-1">
                      Mention Teammate
                    </div>
                    {filteredMentionSuggestions.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-gray-500 italic">No matches found.</div>
                    ) : (
                      filteredMentionSuggestions.map(member => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => handleInsertMention(member)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors"
                        >
                          <div className="h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white" style={{ backgroundColor: member.avatarColor }}>
                            {member.name[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 leading-none">{member.name}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </form>

              {/* Threaded comments rendering */}
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                {rootComments.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic text-center py-6">
                    No comments yet. Start the team conversation!
                  </p>
                ) : (
                  rootComments.map((comment) => {
                    const replies = getCommentReplies(comment.id);

                    return (
                      <div key={comment.id} className="space-y-3 p-3 bg-gray-50/50 dark:bg-slate-900/20 border border-gray-100 dark:border-slate-800/40 rounded-xl">
                        
                        {/* Parent Comment */}
                        <div className="flex gap-2.5">
                          <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0" style={{ backgroundColor: comment.userAvatarColor }}>
                            {comment.userName[0].toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-gray-900 dark:text-white">{comment.userName}</span>
                              <span className="text-[10px] text-gray-400">{new Date(comment.createdAt).toLocaleDateString()}</span>
                            </div>
                            <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 leading-normal">
                              {comment.content}
                            </p>
                            <button
                              onClick={() => {
                                setReplyingToCommentId(comment.id);
                                commentInputRef.current?.focus();
                              }}
                              className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline mt-1.5 cursor-pointer block"
                            >
                              Reply
                            </button>
                          </div>
                        </div>

                        {/* Nested Replies */}
                        {replies.length > 0 && (
                          <div className="pl-6 border-l-2 border-indigo-100 dark:border-slate-800 space-y-3 mt-2">
                            {replies.map(reply => (
                              <div key={reply.id} className="flex gap-2.5 bg-white dark:bg-slate-900/30 p-2.5 rounded-lg border border-gray-50 dark:border-slate-800/20">
                                <div className="h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ backgroundColor: reply.userAvatarColor }}>
                                  {reply.userName[0].toUpperCase()}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-gray-900 dark:text-white">{reply.userName}</span>
                                    <span className="text-[10px] text-gray-400">{new Date(reply.createdAt).toLocaleDateString()}</span>
                                  </div>
                                  <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 leading-normal">
                                    {reply.content}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>

          {/* Column 3: Metadata Sidebar (Status, Priority, Due Date, Assignees picker) */}
          <div className="space-y-6 lg:border-l lg:border-gray-150 lg:dark:border-slate-800 lg:pl-8">
            
            {/* Status & Priority select */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 dark:border-slate-800 pb-1">
                Metadata Settings
              </h4>

              <div>
                <label className="text-[10px] font-bold text-gray-400 block mb-1">KANBAN STATUS</label>
                <select
                  disabled={isReadOnly}
                  value={columnId}
                  onChange={(e) => {
                    setColumnId(e.target.value as ColumnId);
                    if (!isReadOnly) {
                      // Trigger direct move on save changes or automatically!
                      api.put(`/projects/${projectId}/tasks/${taskId}`, { columnId: e.target.value }).then(() => {
                        onRefreshBoard();
                      });
                    }
                  }}
                  className="w-full text-xs font-semibold px-3 py-2 border border-gray-300 dark:border-slate-800 rounded-lg bg-gray-50 dark:bg-slate-950 text-gray-700 dark:text-gray-300 focus:outline-none"
                >
                  <option value="todo">To Do</option>
                  <option value="inprogress">In Progress</option>
                  <option value="review">Under Review</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-400 block mb-1">TASK PRIORITY</label>
                <select
                  disabled={isReadOnly}
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value as any);
                    if (!isReadOnly) {
                      api.put(`/projects/${projectId}/tasks/${taskId}`, { priority: e.target.value }).then(() => {
                        onRefreshBoard();
                      });
                    }
                  }}
                  className="w-full text-xs font-semibold px-3 py-2 border border-gray-300 dark:border-slate-800 rounded-lg bg-gray-50 dark:bg-slate-950 text-gray-700 dark:text-gray-300 focus:outline-none"
                >
                  <option value="low">🌱 Low</option>
                  <option value="medium">⚡ Medium</option>
                  <option value="high">🔥 High</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-400 block mb-1">DEADLINE DUE DATE</label>
                <input
                  disabled={isReadOnly}
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    if (!isReadOnly && e.target.value) {
                      api.put(`/projects/${projectId}/tasks/${taskId}`, { due_date: new Date(e.target.value).toISOString() }).then(() => {
                        onRefreshBoard();
                      });
                    }
                  }}
                  className="w-full text-xs font-semibold px-3 py-2 border border-gray-300 dark:border-slate-800 rounded-lg bg-gray-50 dark:bg-slate-950 text-gray-700 dark:text-gray-300 focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-gray-400 block uppercase tracking-wider">Color-Coded Tags</label>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => setIsTagModalOpen(true)}
                      className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Configure Colors
                    </button>
                  )}
                </div>

                {/* Render active tags */}
                <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800/80 rounded-lg">
                  {task?.labels && task.labels.length > 0 ? (
                    task.labels.map(label => {
                      const style = getTagStyle(label, projectId);
                      return (
                        <span
                          key={label}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border flex items-center gap-1.5 transition-all ${style.bg} ${style.text} ${style.border}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          <span>{label}</span>
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLabel(label)}
                              className="hover:text-rose-500 font-bold ml-1 text-xs cursor-pointer focus:outline-none"
                              title={`Remove ${label}`}
                            >
                              ×
                            </button>
                          )}
                        </span>
                      );
                    })
                  ) : (
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 italic flex items-center py-0.5">
                      No tags assigned
                    </span>
                  )}
                </div>

                {/* Tag quick toggles */}
                {!isReadOnly && (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-gray-400 block font-bold uppercase tracking-wider">Quick Assign / Toggle</span>
                    <div className="flex flex-wrap gap-1 max-h-[85px] overflow-y-auto pr-1">
                      {getProjectTags(projectId).map(tag => {
                        const isAssigned = task?.labels?.includes(tag.name);
                        const style = getTagStyle(tag.name, projectId);
                        return (
                          <button
                            key={tag.name}
                            type="button"
                            onClick={() => handleToggleLabel(tag.name)}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border transition-all cursor-pointer flex items-center gap-1 ${
                              isAssigned
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                : `${style.bg} ${style.text} ${style.border} opacity-70 hover:opacity-100`
                            }`}
                          >
                            <span className={`h-1 w-1 rounded-full ${isAssigned ? 'bg-white' : style.dot}`} />
                            <span>{tag.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Inline New Tag Form */}
                {!isReadOnly && (
                  <div className="flex gap-1">
                    <input
                      type="text"
                      placeholder="Add custom tag name..."
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomLabel();
                        }
                      }}
                      className="flex-1 text-[11px] px-2.5 py-1.5 border border-gray-200 dark:border-slate-800 rounded bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomLabel}
                      disabled={!customTagInput.trim()}
                      className="px-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded flex items-center justify-center cursor-pointer transition-colors"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Pre-requisite Dependencies */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 dark:border-slate-800 pb-1">
                Pre-requisite Dependencies
              </h4>
              
              <div id="dependencies-list-container" className="space-y-2">
                {task.dependencies && task.dependencies.length > 0 ? (
                  task.dependencies.map(depId => {
                    const depTask = allProjectTasks.find(t => t.id === depId);
                    if (!depTask) return null;
                    const isCompleted = depTask.columnId === 'done';

                    return (
                      <div 
                        key={depId} 
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all text-xs ${
                          isCompleted
                            ? 'border-gray-200 dark:border-slate-800 text-gray-400 dark:text-gray-500 bg-gray-50/50 dark:bg-slate-900/10'
                            : 'border-amber-200 dark:border-amber-900/30 bg-amber-50/10 dark:bg-amber-950/5 text-gray-750 dark:text-gray-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className={`font-semibold truncate ${isCompleted ? 'line-through' : ''}`} title={depTask.title}>
                            {depTask.title}
                          </p>
                          <span className={`text-[10px] font-bold flex items-center gap-1 mt-0.5 capitalize ${
                            isCompleted ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${isCompleted ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
                            {isCompleted ? 'Completed' : depTask.columnId === 'inprogress' ? 'In Progress' : depTask.columnId === 'review' ? 'In Review' : 'To Do'}
                          </span>
                        </div>
                        
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDependency(depId)}
                            className="p-1 text-gray-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-colors cursor-pointer"
                            title="Remove dependency link"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 italic py-1">
                    No pre-requisite tasks linked. This task is currently unblocked.
                  </p>
                )}
              </div>

              {/* Add Dependency drop-down selector */}
              {!isReadOnly && (
                <div className="space-y-1">
                  <label className="text-[9px] text-gray-400 block font-bold uppercase tracking-wider">
                    Link Pre-requisite Task
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddDependency(e.target.value);
                      }
                    }}
                    className="w-full text-xs font-semibold px-2.5 py-1.5 border border-gray-300 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 text-gray-700 dark:text-gray-300 focus:outline-none"
                  >
                    <option value="" disabled>-- Select a task to link --</option>
                    {allProjectTasks
                      .filter(t => t.id !== task.id && !task.dependencies?.includes(t.id) && !wouldCreateCycle(task.id, t.id, allProjectTasks))
                      .map(t => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.columnId === 'done' ? 'Completed' : 'Unfinished'})
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            {/* Assignees selector list */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 dark:border-slate-800 pb-1">
                Collaborative Assignees
              </h4>

              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {projectMembers.map((member) => {
                  const isAssigned = task.assignees.includes(member.id);

                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => handleToggleAssignee(member.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between border transition-all ${
                        isAssigned 
                          ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 font-semibold' 
                          : 'border-gray-200 dark:border-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ backgroundColor: member.avatarColor }}>
                          {member.name[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs truncate leading-snug">{member.name}</p>
                          <p className="text-[9px] text-gray-400 capitalize">{member.projectRole}</p>
                        </div>
                      </div>

                      {isAssigned && (
                        <Check size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

        </div>

      </div>
      <TagManagerModal
        projectId={projectId}
        isOpen={isTagModalOpen}
        onClose={() => setIsTagModalOpen(false)}
        onRefreshTags={() => setTagsUpdated(p => p + 1)}
      />
    </div>
  );
}
