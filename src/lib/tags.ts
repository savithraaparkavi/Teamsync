export interface TagStyle {
  bg: string;
  text: string;
  border: string;
  dot: string;
  id: string;
}

export interface TagDefinition {
  name: string;
  colorId: string;
}

export const TAG_COLORS: Record<string, TagStyle> = {
  indigo: {
    id: 'indigo',
    bg: 'bg-indigo-50 dark:bg-indigo-950/20',
    text: 'text-indigo-700 dark:text-indigo-400',
    border: 'border-indigo-150 dark:border-indigo-900/40',
    dot: 'bg-indigo-500'
  },
  sky: {
    id: 'sky',
    bg: 'bg-sky-50 dark:bg-sky-950/20',
    text: 'text-sky-700 dark:text-sky-400',
    border: 'border-sky-150 dark:border-sky-900/40',
    dot: 'bg-sky-500'
  },
  emerald: {
    id: 'emerald',
    bg: 'bg-emerald-50 dark:bg-emerald-950/20',
    text: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-emerald-150 dark:border-emerald-900/40',
    dot: 'bg-emerald-500'
  },
  rose: {
    id: 'rose',
    bg: 'bg-rose-50 dark:bg-rose-950/20',
    text: 'text-rose-700 dark:text-rose-400',
    border: 'border-rose-150 dark:border-rose-900/40',
    dot: 'bg-rose-500'
  },
  amber: {
    id: 'amber',
    bg: 'bg-amber-50 dark:bg-amber-950/20',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-150 dark:border-amber-900/40',
    dot: 'bg-amber-500'
  },
  purple: {
    id: 'purple',
    bg: 'bg-purple-50 dark:bg-purple-950/20',
    text: 'text-purple-700 dark:text-purple-400',
    border: 'border-purple-150 dark:border-purple-900/40',
    dot: 'bg-purple-500'
  },
  pink: {
    id: 'pink',
    bg: 'bg-pink-50 dark:bg-pink-950/20',
    text: 'text-pink-700 dark:text-pink-400',
    border: 'border-pink-150 dark:border-pink-900/40',
    dot: 'bg-pink-500'
  },
  orange: {
    id: 'orange',
    bg: 'bg-orange-50 dark:bg-orange-950/20',
    text: 'text-orange-700 dark:text-orange-400',
    border: 'border-orange-150 dark:border-orange-900/40',
    dot: 'bg-orange-500'
  },
  teal: {
    id: 'teal',
    bg: 'bg-teal-50 dark:bg-teal-950/20',
    text: 'text-teal-700 dark:text-teal-400',
    border: 'border-teal-150 dark:border-teal-900/40',
    dot: 'bg-teal-500'
  },
  gray: {
    id: 'gray',
    bg: 'bg-gray-100 dark:bg-slate-800',
    text: 'text-gray-600 dark:text-gray-300',
    border: 'border-gray-200 dark:border-slate-700',
    dot: 'bg-gray-400'
  }
};

export function getDeterministicColor(name: string): string {
  const colors = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'purple', 'teal', 'pink', 'orange'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
}

export function getProjectTags(projectId: string): TagDefinition[] {
  try {
    const data = localStorage.getItem(`teamsync-tags-${projectId}`);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Failed to get tags from localStorage', e);
  }
  
  // Default tags if none are configured yet
  const defaults: TagDefinition[] = [
    { name: 'Backend', colorId: 'indigo' },
    { name: 'Frontend', colorId: 'sky' },
    { name: 'Database', colorId: 'purple' },
    { name: 'Security', colorId: 'rose' },
    { name: 'UI/UX', colorId: 'pink' },
    { name: 'Realtime', colorId: 'teal' },
    { name: 'Bug', colorId: 'rose' },
    { name: 'Documentation', colorId: 'amber' },
    { name: 'Grading', colorId: 'emerald' },
  ];
  return defaults;
}

export function saveProjectTags(projectId: string, tags: TagDefinition[]) {
  try {
    localStorage.setItem(`teamsync-tags-${projectId}`, JSON.stringify(tags));
  } catch (e) {
    console.error('Failed to save tags to localStorage', e);
  }
}

export function getTagStyle(name: string, projectId: string): TagStyle {
  const tags = getProjectTags(projectId);
  const tag = tags.find(t => t.name.toLowerCase() === name.toLowerCase());
  if (tag && TAG_COLORS[tag.colorId]) {
    return TAG_COLORS[tag.colorId];
  }
  const colorId = getDeterministicColor(name);
  return TAG_COLORS[colorId] || TAG_COLORS.gray;
}
