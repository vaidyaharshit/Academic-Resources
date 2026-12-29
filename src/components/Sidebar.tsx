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
  isAdmin: boolean;
  onNavigate: (view: NavView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  trashCount?: number;
}

const NAV_ITEMS: {
  id: NavView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'departments', label: 'All Departments', icon: Building },
  { id: 'recent', label: 'Recent Files', icon: Clock },
  { id: 'starred', label: 'Starred Files', icon: Star },
  { id: 'trash', label: 'Trash', icon: Trash2, adminOnly: true },
];

export function Sidebar({
  activeView,
  isAdmin,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  trashCount = 0,
}: SidebarProps) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const navContent = (
    <div className="flex h-full flex-col justify-between py-4 px-3">
      <div>
        <div className="flex items-center justify-between px-2 pb-3.5 mb-3 border-b border-[var(--border-color)] md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Academic Hub
            </span>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          Repository
        </p>

        <nav className="space-y-0.5" aria-label="Main navigation">
          {visibleItems.map((item) => {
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
                className={`relative w-full flex items-center justify-between rounded-md px-2.5 py-2 text-[13.5px] transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent-primary)]'
                    : 'font-normal text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'trash' && trashCount > 0 && (
                  <span className="rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    {trashCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--border-color)] pt-3 px-2.5">
        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
          {isAdmin ? 'Administrator Access' : 'Student Portal'}
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">
          {isAdmin
            ? 'Full department, folder & file management.'
            : 'Browse, preview, bookmark & download resources.'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar — flush with left edge of viewport */}
      <aside className="hidden md:block w-60 shrink-0 border-r border-[var(--border-color)] bg-[var(--bg-card)]">
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{navContent}</div>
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
              className="fixed inset-0 bg-slate-900/40"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 h-full w-60 border-r border-[var(--border-color)] bg-[var(--bg-card)] shadow-lg"
            >
              {navContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
