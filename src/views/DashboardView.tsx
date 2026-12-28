import { motion } from 'framer-motion';
import { Building, FolderOpen, FileText, Plus, ArrowRight } from 'lucide-react';
import type { DashboardStats, Department } from '../types/hub';
import { DepartmentIcon } from '../components/DepartmentIcon';
import { DashboardSkeleton } from '../components/Skeletons';

interface DashboardViewProps {
  loading: boolean;
  stats: DashboardStats;
  departments: Department[];
  onOpenDepartment: (dept: Department) => void;
  onCreateDepartment: () => void;
  showWelcomeHeader?: boolean;
}

export function DashboardView({
  loading,
  stats,
  departments,
  onOpenDepartment,
  onCreateDepartment,
  showWelcomeHeader = true,
}: DashboardViewProps) {
  if (loading) {
    return <DashboardSkeleton />;
  }

  const summaryCards = [
    {
      label: 'Total Departments',
      value: stats.totalDepartments,
      icon: Building,
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400',
    },
    {
      label: 'Total Folders',
      value: stats.totalFolders,
      icon: FolderOpen,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400',
    },
    {
      label: 'Total Documents',
      value: stats.totalFiles,
      icon: FileText,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
    },
  ];

  return (
    <div className="space-y-8">
      {showWelcomeHeader ? (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Your Academic Resources, All in One Place.
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Browse exam papers, lecture notes, assignments, and practical files across all departments.
            </p>
          </div>
          <button
            onClick={onCreateDepartment}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors shrink-0 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            New Department
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              All Departments
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Select a department to explore semesters, subjects, and study materials.
            </p>
          </div>
          <button
            onClick={onCreateDepartment}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Department
          </button>
        </div>
      )}

      {showWelcomeHeader && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-2xs"
              >
                <div>
                  <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                    {card.value}
                  </p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div>
        {showWelcomeHeader && (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Departments
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              {departments.length} department{departments.length !== 1 ? 's' : ''}
            </span>
          </div>
        )}

        {departments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
            <Building className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
            <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              No departments yet
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Create your first academic department to start organizing resources.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept, index) => (
              <motion.button
                key={dept.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(index * 0.03, 0.2) }}
                onClick={() => onOpenDepartment(dept)}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 text-left hover:border-[var(--accent-primary)]/50 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <DepartmentIcon icon={dept.icon} className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>

                <div className="mt-4">
                  <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                    {dept.name}
                  </h3>
                  {dept.description && (
                    <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
                      {dept.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-4 border-t border-[var(--border-color)] pt-3 text-xs text-[var(--text-secondary)]">
                  <span>{dept.folder_count ?? 0} folders</span>
                  <span>•</span>
                  <span>{dept.file_count ?? 0} documents</span>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
