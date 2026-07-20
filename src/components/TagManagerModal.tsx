import React, { useState, useEffect } from 'react';
import { TagDefinition, TAG_COLORS, getProjectTags, saveProjectTags } from '../lib/tags';
import { X, Plus, Trash2, Tag, Save, RotateCcw } from 'lucide-react';

interface TagManagerModalProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
  onRefreshTags: () => void;
}

export default function TagManagerModal({ projectId, isOpen, onClose, onRefreshTags }: TagManagerModalProps) {
  const [tags, setTags] = useState<TagDefinition[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState('indigo');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTagName, setEditTagName] = useState('');
  const [editColor, setEditColor] = useState('indigo');

  useEffect(() => {
    if (isOpen) {
      setTags(getProjectTags(projectId));
      setNewTagName('');
      setSelectedColor('indigo');
      setEditingIndex(null);
    }
  }, [isOpen, projectId]);

  if (!isOpen) return null;

  const handleCreateTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newTagName.trim();
    if (!cleanName) return;

    // Check if tag already exists (case insensitive)
    if (tags.some(t => t.name.toLowerCase() === cleanName.toLowerCase())) {
      alert('A tag with this name already exists.');
      return;
    }

    const updated = [...tags, { name: cleanName, colorId: selectedColor }];
    setTags(updated);
    saveProjectTags(projectId, updated);
    setNewTagName('');
    setSelectedColor('indigo');
    onRefreshTags();
  };

  const handleDeleteTag = (nameToDelete: string) => {
    const updated = tags.filter(t => t.name.toLowerCase() !== nameToDelete.toLowerCase());
    setTags(updated);
    saveProjectTags(projectId, updated);
    onRefreshTags();
  };

  const handleStartEdit = (index: number, tag: TagDefinition) => {
    setEditingIndex(index);
    setEditTagName(tag.name);
    setEditColor(tag.colorId);
  };

  const handleSaveEdit = (index: number) => {
    const cleanName = editTagName.trim();
    if (!cleanName) return;

    const updated = [...tags];
    updated[index] = { name: cleanName, colorId: editColor };
    setTags(updated);
    saveProjectTags(projectId, updated);
    setEditingIndex(null);
    onRefreshTags();
  };

  const handleResetToDefaults = () => {
    if (confirm('Are you sure you want to reset tags to default settings? This will overwrite your custom tag colors.')) {
      localStorage.removeItem(`teamsync-tags-${projectId}`);
      const defaults = getProjectTags(projectId);
      setTags(defaults);
      saveProjectTags(projectId, defaults);
      onRefreshTags();
    }
  };

  return (
    <div id="tag-manager-overlay" className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
      <div id="tag-manager-container" className="w-full max-w-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-lg flex flex-col max-h-[90vh] overflow-hidden transition-all">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-150 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
              <Tag size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold font-display text-gray-900 dark:text-white">Project Tag Color Configuration</h3>
              <p className="text-[10px] text-gray-500 dark:text-gray-400">Manage and map colors to task taxonomy labels</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Create New Tag */}
          <form onSubmit={handleCreateTag} className="bg-gray-50/50 dark:bg-slate-950/30 border border-gray-150 dark:border-slate-800/80 rounded-lg p-4 space-y-3">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Create New Color-Coded Tag</h4>
            
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="e.g. Frontend, Critical, QA"
                className="flex-1 text-xs px-3 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
              
              {/* Color Select */}
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="text-xs px-3 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {Object.keys(TAG_COLORS).filter(k => k !== 'gray').map(colorKey => (
                    <option key={colorKey} value={colorKey}>
                      {colorKey.charAt(0).toUpperCase() + colorKey.slice(1)}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={!newTagName.trim()}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1 shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                  <span>Add Tag</span>
                </button>
              </div>
            </div>

            {/* Quick Preview color dot */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-400">Preview:</span>
              {newTagName.trim() ? (
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${TAG_COLORS[selectedColor].bg} ${TAG_COLORS[selectedColor].text} ${TAG_COLORS[selectedColor].border}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${TAG_COLORS[selectedColor].dot}`} />
                  {newTagName.trim()}
                </span>
              ) : (
                <span className="text-[10px] text-gray-400 italic">Type a tag name above</span>
              )}
            </div>
          </form>

          {/* Current tags list */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Active Configuration List</h4>
              <button 
                onClick={handleResetToDefaults}
                className="text-[10px] text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 hover:underline cursor-pointer font-semibold"
              >
                <RotateCcw size={10} />
                Reset Defaults
              </button>
            </div>

            <div className="border border-gray-150 dark:border-slate-800/80 rounded-lg divide-y divide-gray-150 dark:divide-slate-800">
              {tags.map((tag, idx) => {
                const isEditing = editingIndex === idx;
                const style = TAG_COLORS[tag.colorId] || TAG_COLORS.gray;

                return (
                  <div key={tag.name} className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 transition-colors">
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1 mr-4">
                        <input
                          type="text"
                          value={editTagName}
                          onChange={(e) => setEditTagName(e.target.value)}
                          className="text-xs px-2.5 py-1 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg text-gray-900 dark:text-white focus:outline-none flex-1"
                        />
                        <select
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          className="text-xs px-2 py-1 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg text-gray-700 dark:text-gray-300 focus:outline-none"
                        >
                          {Object.keys(TAG_COLORS).filter(k => k !== 'gray').map(colorKey => (
                            <option key={colorKey} value={colorKey}>
                              {colorKey}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleSaveEdit(idx)}
                          className="p-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded-md transition-colors"
                          title="Save Changes"
                        >
                          <Save size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${style.bg} ${style.text} ${style.border}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          {tag.name}
                        </span>
                      </div>
                    )}

                    {!isEditing && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleStartEdit(idx, tag)}
                          className="text-xs text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 px-2 py-1 hover:bg-gray-50 dark:hover:bg-slate-800/50 rounded-md transition-all cursor-pointer font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteTag(tag.name)}
                          className="text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/10 rounded-md transition-all cursor-pointer"
                          title="Delete Tag Configuration"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-gray-50 dark:bg-slate-950 border-t border-gray-150 dark:border-slate-800 px-6 py-3.5 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
