import {
  LayoutDashboard,
  Building,
  Clock,
  Star,
  Trash2,
  X,
  GraduationCap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { NavView } from '../types/hub';

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  trashCount?: number;
}

const NAV_ITEMS: { id: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'departments', label: 'All Departments', icon: Building },
  { id: 'recent', label: 'Recent Files', icon: Clock },
  { id: 'starred', label: 'Starred Files', icon: Star },
  { id: 'trash', label: 'Trash', icon: Trash2 },
];

export function Sidebar({
  activeView,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  trashCount = 0,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col justify-between py-4 px-3">
      <div>
        <div className="flex items-center justify-between px-3 pb-4 mb-2 border-b border-[var(--border-color)] md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Academic Hub
            </span>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (item.id === 'departments' && activeView === 'department');
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'trash' && trashCount > 0 && (
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    {trashCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-app)] p-3.5 text-xs text-[var(--text-secondary)]">
        <p className="font-medium text-[var(--text-primary)]">Open Academic Repository</p>
        <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
          Publicly accessible study materials, exam papers, and notes. No account required.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-60 shrink-0 border-r border-[var(--border-color)] bg-[var(--bg-card)]">
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-900/45"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 h-full w-64 border-r border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl"
            >
              {navContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
