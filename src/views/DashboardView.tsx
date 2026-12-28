import { Building, Plus, FolderOpen, Trash2 } from 'lucide-react';
import type { DashboardStats, Department } from '../types/hub';
import { DepartmentIcon } from '../components/DepartmentIcon';
import { DashboardSkeleton } from '../components/Skeletons';
import { ActionMenu } from '../components/ActionMenu';

interface DashboardViewProps {
  loading: boolean;
  stats: DashboardStats;
  departments: Department[];
  onOpenDepartment: (dept: Department) => void;
  onCreateDepartment: () => void;
  onDeleteDepartment: (dept: Department) => void;
  showWelcomeHeader?: boolean;
}

export function DashboardView({
  loading,
  stats,
  departments,
  onOpenDepartment,
  onCreateDepartment,
  onDeleteDepartment,
  showWelcomeHeader = true,
}: DashboardViewProps) {
  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {showWelcomeHeader
              ? 'Your Academic Resources, All in One Place.'
              : 'All Departments'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {showWelcomeHeader
              ? 'Access exam papers, lecture notes, assignments, and practical files across departments.'
              : 'Select a department to browse semesters, subjects, and study materials.'}
          </p>
        </div>

        <button
          onClick={onCreateDepartment}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Department
        </button>
      </div>

      {/* Unified Repository Summary Strip */}
      {showWelcomeHeader && (
        <div className="grid grid-cols-3 divide-x divide-[var(--border-color)] rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]">
          <div className="px-4 py-3 sm:px-5 sm:py-3.5">
            <p className="text-xs text-[var(--text-muted)]">Total Departments</p>
            <p className="mt-0.5 text-lg sm:text-xl font-semibold tabular-nums text-[var(--text-primary)]">
              {stats.totalDepartments}
            </p>
          </div>
          <div className="px-4 py-3 sm:px-5 sm:py-3.5">
            <p className="text-xs text-[var(--text-muted)]">Total Folders</p>
            <p className="mt-0.5 text-lg sm:text-xl font-semibold tabular-nums text-[var(--text-primary)]">
              {stats.totalFolders}
            </p>
          </div>
          <div className="px-4 py-3 sm:px-5 sm:py-3.5">
            <p className="text-xs text-[var(--text-muted)]">Total Documents</p>
            <p className="mt-0.5 text-lg sm:text-xl font-semibold tabular-nums text-[var(--text-primary)]">
              {stats.totalFiles}
            </p>
          </div>
        </div>
      )}

      {/* Departments Grid */}
      <section aria-label="Departments">
        {showWelcomeHeader && (
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--text-secondary)]">
              Departments
            </h2>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {departments.length} available
            </span>
          </div>
        )}

        {departments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <Building className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-medium text-[var(--text-primary)]">
              No departments created yet
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--text-secondary)] leading-relaxed">
              Add an academic department to organize year-wise folders, exam papers, and lecture notes.
            </p>
            <button
              onClick={onCreateDepartment}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Department
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {departments.map((dept) => (
              <div
                key={dept.id}
                onClick={() => onOpenDepartment(dept)}
                className="group cursor-pointer flex items-start gap-3.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-4 text-left hover:border-slate-300 dark:hover:border-slate-600 hover:bg-[var(--bg-app)]/50 transition-colors"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent-primary)] transition-colors">
                  <DepartmentIcon icon={dept.icon} className="h-[18px] w-[18px]" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-[14.5px] font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                      {dept.name}
                    </h3>
                    <ActionMenu
                      items={[
                        {
                          label: 'Open Department',
                          icon: FolderOpen,
                          onClick: () => onOpenDepartment(dept),
                        },
                        {
                          label: 'Delete Department',
                          icon: Trash2,
                          destructive: true,
                          onClick: () => onDeleteDepartment(dept),
                        },
                      ]}
                    />
                  </div>

                  {dept.description && (
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] line-clamp-1">
                      {dept.description}
                    </p>
                  )}

                  <p className="mt-2.5 text-xs text-[var(--text-secondary)] tabular-nums">
                    {dept.folder_count ?? 0} folders · {dept.file_count ?? 0} documents
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
