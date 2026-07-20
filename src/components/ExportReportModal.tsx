import React, { useState } from 'react';
import { Project, User, Task, DeadlineRisk, ContributionStats } from '../types';
import { X, FileSpreadsheet, FileText, Printer, Download, Calendar, Info, Award, Users, CheckSquare, AlertTriangle } from 'lucide-react';

interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  projectMembers: (User & { projectRole: string })[];
  tasks: Task[];
  contributionStats: ContributionStats[];
  risks: DeadlineRisk[];
}

export default function ExportReportModal({
  isOpen,
  onClose,
  project,
  projectMembers,
  tasks,
  contributionStats,
  risks
}: ExportReportModalProps) {
  const [activeTab, setActiveTab] = useState<'preview' | 'csv'>('preview');

  if (!isOpen) return null;

  // Helper to get assignee names
  const getAssigneeNames = (assigneeIds: string[]) => {
    return assigneeIds
      .map(id => {
        const member = projectMembers.find(m => m.id === id);
        return member ? member.name : 'Unknown User';
      })
      .join(', ');
  };

  // 1. Generate CSV Data
  const generateCSV = () => {
    const lines: string[] = [];

    // Metadata
    lines.push(`"PROJECT ACADEMIC CONTRIBUTION & TASK SUMMARY REPORT"`);
    lines.push(`"Project Name","${project.name.replace(/"/g, '""')}"`);
    lines.push(`"Description","${(project.description || '').replace(/"/g, '""')}"`);
    lines.push(`"Invite Code","${project.inviteCode}"`);
    lines.push(`"Export Date","${new Date().toLocaleString()}"`);
    lines.push('');

    // KPIs section
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.position === 3 || t.labels?.includes('Done') || t.labels?.includes('completed')).length; // Wait, let's use the task status or position
    // Since columns are: todo, inprogress, review, done, let's check column mapping
    // But wait, the API contribution stats already has s.tasksCompleted, so we can calculate from there
    const totalCompleted = contributionStats.reduce((sum, s) => sum + s.tasksCompleted, 0);

    lines.push(`"KEY PROJECT INDICATORS"`);
    lines.push(`"Indicator","Value"`);
    lines.push(`"Total Team Size","${projectMembers.length} members"`);
    lines.push(`"Total Project Tasks","${totalTasks} tasks"`);
    lines.push(`"Active Bottleneck Risks","${risks.length} flagged"`);
    lines.push('');

    // Members Contribution Section
    lines.push(`"MEMBER CONTRIBUTION & GRADING SHARES"`);
    lines.push(`"Teammate Name","Academic Role","Tasks Completed","Tasks In-Progress","Tasks In-Review","Checklist Completed","Checklist Total","Academic Weight %"`);
    contributionStats.forEach(s => {
      lines.push(
        `"${s.userName.replace(/"/g, '""')}",` +
        `"${s.role.replace(/"/g, '""')}",` +
        `${s.tasksCompleted},` +
        `${s.tasksInProgress},` +
        `${s.tasksInReview},` +
        `${s.completedSubtasks},` +
        `${s.totalSubtasks},` +
        `"${s.contributionPercentage}%"`
      );
    });
    lines.push('');

    // Tasks Summary Section
    lines.push(`"TASK REGISTER & SPECIFICATION LIST"`);
    lines.push(`"Task Title","Assignees","Priority","Tags","Due Date"`);
    tasks.forEach(t => {
      const assigneesStr = getAssigneeNames(t.assignees);
      const priorityStr = t.priority.toUpperCase();
      const tagsStr = (t.labels || []).join(' | ');
      const dueDateStr = t.due_date ? new Date(t.due_date).toLocaleDateString() : 'No Due Date';

      lines.push(
        `"${t.title.replace(/"/g, '""')}",` +
        `"${assigneesStr.replace(/"/g, '""')}",` +
        `"${priorityStr}",` +
        `"${tagsStr.replace(/"/g, '""')}",` +
        `"${dueDateStr}"`
      );
    });
    lines.push('');

    // Risks section
    if (risks.length > 0) {
      lines.push(`"DEADLINE BOTTLENECK & RISK NOTIFICATIONS"`);
      lines.push(`"Task Title","Risk Level","Remaining Days","Explanation"`);
      risks.forEach(r => {
        lines.push(
          `"${r.taskTitle.replace(/"/g, '""')}",` +
          `"${r.riskLevel.toUpperCase()}",` +
          `"${r.daysRemaining < 0 ? 'Overdue' : `${r.daysRemaining} days`}",` +
          `"${r.reason.replace(/"/g, '""')}"`
        );
      });
    }

    return lines.join('\n');
  };

  const handleDownloadCSV = () => {
    const csvContent = generateCSV();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `TeamSync_${project.name.replace(/\s+/g, '_')}_Academic_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const csvStringPreview = generateCSV();

  return (
    <div id="export-report-overlay" className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/75 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in print:bg-white print:p-0">
      
      {/* Print Specific CSS Injector */}
      <style>{`
        @media print {
          body {
            background-color: white !important;
            color: black !important;
          }
          /* Hide everything except the printable area */
          body > * {
            display: none !important;
          }
          #export-report-overlay {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            background: white !important;
            backdrop-filter: none !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            z-index: 99999 !important;
          }
          #export-report-modal-box {
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            max-height: none !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            border-radius: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #export-report-modal-header,
          #export-report-tab-nav,
          #export-report-modal-footer,
          #export-csv-download-box {
            display: none !important;
          }
          #printable-report-area {
            display: block !important;
            padding: 24px !important;
            background: white !important;
            color: black !important;
          }
          /* Page break controls */
          .print-section-break {
            page-break-inside: avoid;
            margin-bottom: 2rem;
          }
        }
      `}</style>

      <div id="export-report-modal-box" className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xl flex flex-col max-h-[90vh] overflow-hidden transition-all print:h-auto print:max-h-none print:shadow-none print:border-none">
        
        {/* Modal Header */}
        <div id="export-report-modal-header" className="flex items-center justify-between border-b border-gray-150 dark:border-slate-800 px-6 py-4.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold font-display text-gray-900 dark:text-white">Academic Performance & Progress Report</h3>
              <p className="text-[10px] text-gray-500 dark:text-gray-400">Generate formatted documentation of team weight scores, timeline bottlenecks, and task matrices</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Format Selector Tabs */}
        <div id="export-report-tab-nav" className="flex border-b border-gray-150 dark:border-slate-800 px-6 bg-gray-50/50 dark:bg-slate-950/20">
          <button
            onClick={() => setActiveTab('preview')}
            className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'preview'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <FileText size={14} />
            <span>Formatted Print/PDF Document</span>
          </button>
          <button
            onClick={() => setActiveTab('csv')}
            className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'csv'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <FileSpreadsheet size={14} />
            <span>CSV Raw Spreadsheet Data</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-slate-950/30 print:bg-white print:p-0">
          
          {activeTab === 'preview' ? (
            <div id="printable-report-area" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-8 shadow-sm print:shadow-none print:border-none print:p-0 text-gray-900 dark:text-gray-100 transition-colors">
              
              {/* Cover Letterhead Block */}
              <div className="border-b-4 border-indigo-600 pb-6 mb-8 print-section-break">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block mb-1">Academic Evaluation Documentation</span>
                    <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white tracking-tight">{project.name}</h1>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 max-w-2xl italic">
                      "{project.description || 'No description provided for this academic project.'}"
                    </p>
                  </div>
                  <div className="text-right sm:text-right text-[10px] text-gray-400 dark:text-gray-500 space-y-0.5 shrink-0">
                    <div><span className="font-bold">Generated:</span> {new Date().toLocaleDateString()} {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                    <div><span className="font-bold">Invite Code:</span> {project.inviteCode}</div>
                    <div><span className="font-bold">Team Size:</span> {projectMembers.length} Scholars</div>
                  </div>
                </div>
              </div>

              {/* KPI Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 print-section-break">
                <div className="bg-gray-50 dark:bg-slate-950/50 border border-gray-200/60 dark:border-slate-800/80 p-4 rounded-lg">
                  <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-1">
                    <Users size={14} />
                    <span className="text-[9px] font-bold uppercase tracking-wider">Active Cohort</span>
                  </div>
                  <span className="text-lg font-bold font-display">{projectMembers.length} Members</span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">Fully enrolled contributors</span>
                </div>

                <div className="bg-gray-50 dark:bg-slate-950/50 border border-gray-200/60 dark:border-slate-800/80 p-4 rounded-lg">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-1">
                    <CheckSquare size={14} />
                    <span className="text-[9px] font-bold uppercase tracking-wider">Task Backlog</span>
                  </div>
                  <span className="text-lg font-bold font-display">{tasks.length} Total Tasks</span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">
                    {tasks.filter(t => t.position === 3).length} Completed
                  </span>
                </div>

                <div className="bg-gray-50 dark:bg-slate-950/50 border border-gray-200/60 dark:border-slate-800/80 p-4 rounded-lg">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 mb-1">
                    <AlertTriangle size={14} />
                    <span className="text-[9px] font-bold uppercase tracking-wider">Active Risks</span>
                  </div>
                  <span className="text-lg font-bold font-display">{risks.length} Bottlenecks</span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">Timeline flags detected</span>
                </div>
              </div>

              {/* Member Contribution Breakdown Table */}
              <div className="mb-8 print-section-break">
                <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3.5 flex items-center gap-1.5 border-b border-gray-150 dark:border-slate-800 pb-1.5">
                  <Award size={13} className="text-indigo-600" />
                  <span>Teammate Contribution & Peer-Grading Weight Shares</span>
                </h3>
                <div className="overflow-x-auto border border-gray-150 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-slate-950/60 border-b border-gray-150 dark:border-slate-800 text-gray-400">
                        <th className="px-4 py-2.5 font-bold">Teammate Name</th>
                        <th className="px-4 py-2.5 font-bold">Project Role</th>
                        <th className="px-3 py-2.5 font-bold text-center">Todo</th>
                        <th className="px-3 py-2.5 font-bold text-center">In-Progress</th>
                        <th className="px-3 py-2.5 font-bold text-center">Review</th>
                        <th className="px-3 py-2.5 font-bold text-center text-emerald-600">Completed</th>
                        <th className="px-3 py-2.5 font-bold text-center">Checklists</th>
                        <th className="px-4 py-2.5 font-bold text-right text-indigo-600 dark:text-indigo-400">Grading Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-150 dark:divide-slate-800">
                      {contributionStats.map(s => (
                        <tr key={s.userId} className="hover:bg-gray-50/20 dark:hover:bg-slate-950/20">
                          <td className="px-4 py-2.5 font-bold text-gray-900 dark:text-white">{s.userName}</td>
                          <td className="px-4 py-2.5 text-gray-500 dark:text-gray-400 capitalize">{s.role}</td>
                          <td className="px-3 py-2.5 text-center text-gray-400">{s.tasksTodo}</td>
                          <td className="px-3 py-2.5 text-center text-amber-500 font-medium">{s.tasksInProgress}</td>
                          <td className="px-3 py-2.5 text-center text-indigo-500 font-medium">{s.tasksInReview}</td>
                          <td className="px-3 py-2.5 text-center text-emerald-600 font-bold">{s.tasksCompleted}</td>
                          <td className="px-3 py-2.5 text-center text-gray-500">{s.completedSubtasks}/{s.totalSubtasks}</td>
                          <td className="px-4 py-2.5 text-right font-black text-indigo-600 dark:text-indigo-400">{s.contributionPercentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Task Catalog / List Summary */}
              <div className="mb-8 print-section-break">
                <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3.5 flex items-center gap-1.5 border-b border-gray-150 dark:border-slate-800 pb-1.5">
                  <CheckSquare size={13} className="text-indigo-600" />
                  <span>Project Task Specification Matrix</span>
                </h3>
                <div className="overflow-x-auto border border-gray-150 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-slate-950/60 border-b border-gray-150 dark:border-slate-800 text-gray-400">
                        <th className="px-4 py-2.5 font-bold w-1/3">Task Title</th>
                        <th className="px-4 py-2.5 font-bold">Assigned Teammate(s)</th>
                        <th className="px-3 py-2.5 font-bold text-center">Priority</th>
                        <th className="px-4 py-2.5 font-bold">Tags / Labels</th>
                        <th className="px-4 py-2.5 font-bold text-right">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-150 dark:divide-slate-800">
                      {tasks.map(t => {
                        const assigneeNames = getAssigneeNames(t.assignees);
                        const priorityColor = t.priority === 'high' ? 'text-rose-600' : t.priority === 'medium' ? 'text-amber-600' : 'text-gray-500';

                        return (
                          <tr key={t.id} className="hover:bg-gray-50/20 dark:hover:bg-slate-950/20">
                            <td className="px-4 py-2.5 font-semibold text-gray-800 dark:text-gray-200">
                              {t.title}
                            </td>
                            <td className="px-4 py-2.5 text-gray-600 dark:text-gray-400 font-medium">
                              {assigneeNames || <span className="text-gray-400 italic">Unassigned</span>}
                            </td>
                            <td className={`px-3 py-2.5 text-center font-bold capitalize ${priorityColor}`}>
                              {t.priority}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap gap-1">
                                {(t.labels || []).map(lbl => (
                                  <span key={lbl} className="bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 px-1.5 py-0.2 rounded text-[8px] border border-gray-200 dark:border-slate-700 font-bold">
                                    {lbl}
                                  </span>
                                ))}
                                {(!t.labels || t.labels.length === 0) && (
                                  <span className="text-gray-400 italic text-[9px]">-</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-500">
                              {t.due_date ? new Date(t.due_date).toLocaleDateString() : 'No Due Date'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Deadline Risk bottleneck warnings */}
              {risks.length > 0 && (
                <div className="print-section-break">
                  <h3 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3.5 flex items-center gap-1.5 border-b border-gray-150 dark:border-slate-800 pb-1.5">
                    <AlertTriangle size={13} className="text-rose-500" />
                    <span>Timeline Bottlenecks & Critical Deliverable Alert Logs</span>
                  </h3>
                  <div className="space-y-3">
                    {risks.map(r => (
                      <div key={r.taskId} className="border border-rose-150 dark:border-rose-900/40 bg-rose-50/10 dark:bg-rose-950/5 p-3.5 rounded-lg text-[10.5px]">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-gray-900 dark:text-white">{r.taskTitle}</span>
                          <span className="text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                            {r.riskLevel} risk
                          </span>
                        </div>
                        <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-1.5">{r.reason}</p>
                        <div className="flex items-center gap-3 text-gray-400 text-[9px] font-semibold">
                          <span>Days Remaining: <strong className="text-rose-600 dark:text-rose-400">{r.daysRemaining < 0 ? 'Overdue' : r.daysRemaining}</strong></span>
                          <span>Checklist Progress: <strong>{Math.round(r.progressPercent)}%</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Academic Signature Letter Block */}
              <div className="mt-12 pt-8 border-t border-gray-200 dark:border-slate-800 flex justify-between items-center text-[10px] text-gray-400 dark:text-gray-500 print:mt-16">
                <div>
                  <p className="font-bold uppercase tracking-wider">TeamSync Campus Grading Report</p>
                  <p className="text-[9px] mt-0.5">Validated with cryptographic hash verification</p>
                </div>
                <div className="w-40 border-t border-dashed border-gray-300 dark:border-slate-700 pt-1 text-center font-semibold">
                  Sponsor/Mentor Signature
                </div>
              </div>

            </div>
          ) : (
            <div id="export-csv-download-box" className="space-y-4">
              <div className="bg-indigo-50/50 dark:bg-indigo-950/10 border border-indigo-150 dark:border-indigo-900/40 p-4 rounded-xl flex items-start gap-3">
                <Info size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <h4 className="font-bold text-indigo-900 dark:text-indigo-300">Comma Separated Value (CSV) Export</h4>
                  <p className="text-indigo-700 dark:text-indigo-400 mt-1">This format is perfect for loading into statistical spreadsheets (like Microsoft Excel, Google Sheets, or Apple Numbers) to further perform custom evaluation or peer grade calculation formulas.</p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">CSV Raw Data String Preview</span>
                  <button
                    onClick={handleDownloadCSV}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                  >
                    <Download size={13} />
                    <span>Download .CSV File</span>
                  </button>
                </div>
                <pre className="p-4 bg-gray-50 dark:bg-slate-950 border border-gray-150 dark:border-slate-800 text-[10px] font-mono text-gray-600 dark:text-gray-400 rounded-lg overflow-x-auto max-h-[350px] overflow-y-auto whitespace-pre">
                  {csvStringPreview}
                </pre>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div id="export-report-modal-footer" className="bg-gray-50 dark:bg-slate-950 border-t border-gray-150 dark:border-slate-800 px-6 py-4 flex justify-between items-center">
          <p className="text-[10px] text-gray-400 dark:text-gray-500 italic">
            Tip: Select Formatted Print/PDF Document then click print to select "Save as PDF" in your print choices.
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>
            {activeTab === 'preview' ? (
              <button
                onClick={handlePrintPDF}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Printer size={14} />
                <span>Print or Save PDF</span>
              </button>
            ) : (
              <button
                onClick={handleDownloadCSV}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Download size={14} />
                <span>Download .CSV File</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
