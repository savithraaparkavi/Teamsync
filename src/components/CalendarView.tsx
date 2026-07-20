import React, { useState } from 'react';
import { Task, ColumnId } from '../types';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, ArrowUpRight } from 'lucide-react';

interface CalendarViewProps {
  tasks: Task[];
  onOpenTaskDetails: (taskId: string) => void;
}

export default function CalendarView({ tasks, onOpenTaskDetails }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Helper to change month
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Get name of month
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Compute calendar days
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];

  // Blank slots for days of prior month
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }

  // Days of current month
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(new Date(year, month, d));
  }

  // Map tasks to dates
  const getTasksForDate = (date: Date) => {
    return tasks.filter(task => {
      if (!task.due_date) return false;
      const dDate = new Date(task.due_date);
      return dDate.getDate() === date.getDate() &&
             dDate.getMonth() === date.getMonth() &&
             dDate.getFullYear() === date.getFullYear();
    });
  };

  const colPrioColor: Record<ColumnId, string> = {
    todo: 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300 border-l-2 border-l-gray-400',
    inprogress: 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 border-l-2 border-l-blue-500',
    review: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border-l-2 border-l-amber-500',
    done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 border-l-2 border-l-emerald-500',
  };

  return (
    <div id="calendar-container" className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm animate-fade-in transition-colors">
      
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row justify-between items-center border-b border-gray-150 dark:border-slate-800 pb-4 mb-6 gap-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 rounded-lg flex items-center justify-center">
            <CalendarIcon size={18} />
          </div>
          <div>
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white leading-none">
              Teammate Deadlines Calendar
            </h3>
            <p className="text-xs text-gray-400 mt-1">
              Visualize task milestones and delivery schedules across current months.
            </p>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center gap-2">
          <button
            id="prev-month-btn"
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg border border-gray-300 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-300 cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-bold font-display text-gray-800 dark:text-gray-200 min-w-[120px] text-center">
            {monthNames[month]} {year}
          </span>
          <button
            id="next-month-btn"
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg border border-gray-300 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-300 cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Weekdays Row */}
      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
        <div>Sun</div>
        <div>Mon</div>
        <div>Tue</div>
        <div>Wed</div>
        <div>Thu</div>
        <div>Fri</div>
        <div>Sat</div>
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-2">
        {calendarCells.map((date, idx) => {
          if (!date) {
            return (
              <div 
                key={`empty-${idx}`} 
                className="h-28 bg-gray-50/50 dark:bg-slate-950/20 border border-gray-100 dark:border-slate-800/40 rounded-xl opacity-30"
              ></div>
            );
          }

          const dayTasks = getTasksForDate(date);
          const isToday = new Date().toDateString() === date.toDateString();

          return (
            <div
              key={`day-${date.getDate()}`}
              className={`h-28 p-2 border rounded-xl flex flex-col gap-1.5 overflow-hidden transition-colors ${
                isToday 
                  ? 'border-indigo-500 bg-indigo-50/10 dark:bg-indigo-950/10' 
                  : 'border-gray-150 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              {/* Day Number */}
              <div className="flex justify-between items-center">
                <span className={`text-[11px] font-bold ${
                  isToday 
                    ? 'bg-indigo-600 text-white h-5 w-5 rounded-full flex items-center justify-center font-display' 
                    : 'text-gray-500 dark:text-gray-400'
                }`}>
                  {date.getDate()}
                </span>
                {dayTasks.length > 0 && (
                  <span className="text-[9px] bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400 px-1 py-0.2 rounded font-bold">
                    {dayTasks.length} task{dayTasks.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {/* Tasks due on this day */}
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {dayTasks.map(task => (
                  <button
                    key={task.id}
                    onClick={() => onOpenTaskDetails(task.id)}
                    className={`w-full text-left px-1.5 py-0.5 text-[9px] font-semibold rounded truncate hover:scale-[1.02] active:scale-95 transition-all text-ellipsis cursor-pointer block ${
                      colPrioColor[task.columnId]
                    }`}
                    title={task.title}
                  >
                    {task.title}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
