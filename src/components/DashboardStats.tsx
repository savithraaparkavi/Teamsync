import React, { useState, useEffect } from 'react';
import { Project, User, Task, ContributionStats, DeadlineRisk } from '../types';
import { api } from '../lib/api';
import { 
  BarChart2, AlertTriangle, ShieldCheck, Award, CheckCircle, Clock, Activity, 
  HelpCircle, UserCheck, GraduationCap, ChevronRight, FileSpreadsheet, FileText
} from 'lucide-react';
import ExportReportModal from './ExportReportModal';

interface DashboardStatsProps {
  projectId: string;
  project?: Project;
  projectMembers?: (User & { projectRole: string })[];
  tasks?: Task[];
}

export default function DashboardStats({ 
  projectId, 
  project: initialProject, 
  projectMembers: initialMembers, 
  tasks: initialTasks 
}: DashboardStatsProps) {
  const [stats, setStats] = useState<ContributionStats[]>([]);
  const [risks, setRisks] = useState<DeadlineRisk[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Local state for missing loaded info if any
  const [project, setProject] = useState<Project | null>(initialProject || null);
  const [projectMembers, setProjectMembers] = useState<(User & { projectRole: string })[]>(initialMembers || []);
  const [tasks, setTasks] = useState<Task[]>(initialTasks || []);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const fetchStatsAndRisks = async () => {
    try {
      setLoading(true);
      const statsData = await api.get<ContributionStats[]>(`/projects/${projectId}/contribution`);
      setStats(statsData);

      const risksData = await api.get<DeadlineRisk[]>(`/projects/${projectId}/risks`);
      setRisks(risksData);

      // If props were not passed, fetch them in the background
      if (!initialProject) {
        const projects = await api.get<Project[]>('/projects');
        const matched = projects.find(p => p.id === projectId);
        if (matched) setProject(matched);
      }
      if (!initialMembers || initialMembers.length === 0) {
        const members = await api.get<(User & { projectRole: string })[]>(`/projects/${projectId}/members`);
        setProjectMembers(members);
      }
      if (!initialTasks || initialTasks.length === 0) {
        const projectTasks = await api.get<Task[]>(`/projects/${projectId}/tasks`);
        setTasks(projectTasks);
      }
    } catch (err) {
      console.error('Failed to load stats dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatsAndRisks();
  }, [projectId]);

  useEffect(() => {
    if (initialProject) setProject(initialProject);
  }, [initialProject]);

  useEffect(() => {
    if (initialMembers) setProjectMembers(initialMembers);
  }, [initialMembers]);

  useEffect(() => {
    if (initialTasks) setTasks(initialTasks);
  }, [initialTasks]);

  const handleExportCSV = () => {
    // Compile data into CSV string
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "TeamSync Contribution and Grading Report\n";
    csvContent += `Generated on: ${new Date().toLocaleDateString()}\n\n`;
    csvContent += "Teammate,Role,Todo,In Progress,In Review,Completed,Subtasks Total,Subtasks Completed,Contribution Score %\n";
    
    stats.forEach(s => {
      csvContent += `"${s.userName}","${s.role}",${s.tasksTodo},${s.tasksInProgress},${s.tasksInReview},${s.tasksCompleted},${s.totalSubtasks},${s.completedSubtasks},${s.contributionPercentage}%\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "TeamSync_Academic_Contribution_Report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-8">
        <div className="h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs text-gray-500">Compiling peer grading metrics & checking risk indicators...</p>
      </div>
    );
  }

  // Find top contributor
  const topContributor = stats.reduce((prev, current) => 
    (prev.contributionPercentage > current.contributionPercentage) ? prev : current, stats[0]
  );

  return (
    <div id="dashboard-wrapper" className="space-y-8 animate-fade-in">
      
      {/* Overview stats cards bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Card 1: Grading Fairness */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-5 rounded-xl flex items-center gap-4 shadow-sm transition-colors">
          <div className="h-10 w-10 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 rounded-lg flex items-center justify-center">
            <Award size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block">
              Grading Index
            </span>
            <span className="text-lg font-bold text-gray-900 dark:text-white block mt-0.5 font-display">
              Equitable Distribution
            </span>
          </div>
        </div>

        {/* Card 2: At-Risk Deliverables */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-5 rounded-xl flex items-center gap-4 shadow-sm transition-colors">
          <div className="h-10 w-10 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 rounded-lg flex items-center justify-center">
            <AlertTriangle size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block">
              Active Risks
            </span>
            <span className="text-lg font-bold text-gray-900 dark:text-white block mt-0.5 font-display">
              {risks.filter(r => r.riskLevel === 'high').length} High / {risks.filter(r => r.riskLevel === 'medium').length} Medium
            </span>
          </div>
        </div>

        {/* Card 3: Top Participant */}
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-5 rounded-xl flex items-center gap-4 shadow-sm transition-colors">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 rounded-lg flex items-center justify-center">
            <UserCheck size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest block">
              Top Deliverer
            </span>
            <span className="text-lg font-bold text-gray-900 dark:text-white block mt-0.5 font-display truncate max-w-[140px]">
              {topContributor ? topContributor.userName : 'N/A'}
            </span>
          </div>
        </div>

        {/* Card 4: Grading Report Export */}
        <button
          id="export-grading-report-btn"
          onClick={() => setIsExportModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white p-5 rounded-xl flex items-center gap-4 shadow-sm hover:shadow-md transition-all cursor-pointer text-left w-full animate-pulse-subtle"
        >
          <div className="h-10 w-10 bg-indigo-500 text-white rounded-lg flex items-center justify-center">
            <FileText size={20} />
          </div>
          <div>
            <span className="text-[10px] font-semibold text-indigo-200 uppercase tracking-widest block">
              Academic Report
            </span>
            <span className="text-lg font-bold block mt-0.5 font-display">
              Export Report
            </span>
          </div>
        </button>

      </div>

      {/* Grid: Contribution Tracker vs Deadline Risks */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Left Columns (Col Span 2): Contribution Tracker Details */}
        <div className="xl:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-colors">
            
            {/* Header */}
            <div className="flex justify-between items-center border-b border-gray-150 dark:border-slate-800 pb-4 mb-6">
              <div>
                <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                  <BarChart2 size={18} className="text-indigo-600" />
                  <span>Teammate Contribution Tracker</span>
                </h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  Evaluates grading shares based on task statuses and deliverables checklists compiled.
                </p>
              </div>
            </div>

            {/* List of members visual breakdown */}
            <div className="space-y-6">
              {stats.map((s) => (
                <div key={s.userId} className="space-y-2 p-4 border border-gray-100 dark:border-slate-800/80 rounded-xl hover:bg-gray-50/50 dark:hover:bg-slate-900/40 transition-colors">
                  
                  {/* Name and avatar row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: s.avatarColor }}>
                        {s.userName[0].toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-white leading-snug">{s.userName}</h4>
                        <span className="text-[9px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider capitalize">{s.role}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <div className="text-gray-500 dark:text-gray-400">
                        Tasks: <span className="text-indigo-600 dark:text-indigo-400 font-bold">{s.tasksCompleted} done</span> ({s.tasksInProgress} in-progress, {s.tasksInReview} review)
                      </div>
                      <div className="text-gray-500 dark:text-gray-400">
                        Checklist: <span className="text-emerald-600 font-bold">{s.completedSubtasks}/{s.totalSubtasks}</span>
                      </div>
                    </div>
                  </div>

                  {/* Contribution bar slider */}
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Project Weight score</span>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">{s.contributionPercentage}%</span>
                    </div>
                    
                    {/* Visual Progress Line */}
                    <div className="h-2.5 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all duration-500" 
                        style={{ width: `${s.contributionPercentage}%` }}
                      ></div>
                    </div>
                  </div>

                </div>
              ))}
            </div>

          </div>
        </div>

        {/* Right Column (Col Span 1): Deadline Risk Indicators */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-colors">
            
            {/* Header */}
            <div className="border-b border-gray-150 dark:border-slate-800 pb-4 mb-4">
              <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                <AlertTriangle size={18} className="text-indigo-600" />
                <span>Deadline Risk Indicators</span>
              </h3>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Autonomously flags bottleneck tasks based on due date proximity and checklist progress.
              </p>
            </div>

            {/* List of Risks */}
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {risks.length === 0 ? (
                <div className="text-center py-8 text-xs text-gray-400 dark:text-gray-500 italic">
                  All tasks are completed, or no active tasks found!
                </div>
              ) : (
                risks.map((risk) => {
                  const levelColors = {
                    high: 'border-l-4 border-l-rose-500 bg-rose-50/30 dark:bg-rose-950/10 text-rose-800 dark:text-rose-300',
                    medium: 'border-l-4 border-l-amber-500 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300',
                    low: 'border-l-4 border-l-gray-300 bg-gray-50/30 dark:bg-slate-800/20 text-gray-600 dark:text-gray-400',
                  };

                  const badgeColors = {
                    high: 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400',
                    medium: 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
                    low: 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400',
                  };

                  return (
                    <div key={risk.taskId} className={`p-4.5 rounded-xl border border-gray-100 dark:border-slate-800/60 ${levelColors[risk.riskLevel]}`}>
                      
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <h4 className="text-xs font-bold truncate leading-snug">
                          {risk.taskTitle}
                        </h4>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${badgeColors[risk.riskLevel]}`}>
                          {risk.riskLevel}
                        </span>
                      </div>

                      <p className="text-[10px] leading-relaxed mb-3">
                        {risk.reason}
                      </p>

                      <div className="flex items-center justify-between text-[10px] font-semibold border-t border-gray-200/40 dark:border-slate-800/30 pt-2.5">
                        <div className="flex items-center gap-1">
                          <Clock size={11} />
                          <span>
                            {risk.daysRemaining < 0 
                              ? 'Overdue' 
                              : risk.daysRemaining === 0 
                                ? 'Due Today' 
                                : `${risk.daysRemaining} days left`}
                          </span>
                        </div>
                        <div>
                          Checklist: {Math.round(risk.progressPercent)}% done
                        </div>
                      </div>

                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>

      </div>

      {project && (
        <ExportReportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          project={project}
          projectMembers={projectMembers}
          tasks={tasks}
          contributionStats={stats}
          risks={risks}
        />
      )}

    </div>
  );
}
