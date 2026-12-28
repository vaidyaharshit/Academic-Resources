import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  Menu,
  GraduationCap,
  Folder,
  Building,
  X,
} from 'lucide-react';
import { hubApi } from '../lib/api';
import type { AcademicFile, Department, Folder as FolderType, NavView, SearchResults } from '../types/hub';
import { FileIcon } from './FileIcon';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (view: NavView) => void;
  onOpenDepartment: (dept: Department) => void;
  onOpenFolder: (departmentId: string, folderId: string) => void;
  onPreviewFile: (file: AcademicFile) => void;
}

export function Header({
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onNavigate,
  onOpenDepartment,
  onOpenFolder,
  onPreviewFile,
}: HeaderProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await hubApi.search(trimmed);
        setResults(res);
        setDropdownOpen(true);
      } catch {
        setResults(null);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const totalMatches =
    (results?.departments.length || 0) +
    (results?.folders.length || 0) +
    (results?.files.length || 0);

  const handleSelectDept = (dept: Department) => {
    setDropdownOpen(false);
    setQuery('');
    onOpenDepartment(dept);
  };

  const handleSelectFolder = (folder: FolderType) => {
    setDropdownOpen(false);
    setQuery('');
    onOpenFolder(folder.department_id, folder.id);
  };

  const handleSelectFile = (file: AcademicFile) => {
    setDropdownOpen(false);
    onPreviewFile(file);
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-color)] bg-[var(--bg-card)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Menu + Brand */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <span className="block text-sm font-semibold tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
                Academic Resource Hub
              </span>
              <span className="block text-[11px] text-[var(--text-muted)]">
                Student Knowledge Repository
              </span>
            </div>
          </button>
        </div>

        {/* Center: Global Search */}
        <div ref={wrapperRef} className="relative flex-1 max-w-xl">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onFocus={() => query.trim() && setDropdownOpen(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search departments, folders, notes, exam papers..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15 transition-all"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setResults(null);
                  setDropdownOpen(false);
                }}
                className="absolute right-2.5 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Search Suggestions Dropdown */}
          {dropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-2 shadow-xl z-50">
              {searching ? (
                <p className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                  Searching academic resources...
                </p>
              ) : totalMatches === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                  No matching departments, folders, or documents found.
                </p>
              ) : (
                <div className="space-y-2">
                  {results && results.departments.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Departments
                      </p>
                      {results.departments.map((dept) => (
                        <button
                          key={dept.id}
                          onClick={() => handleSelectDept(dept)}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <Building className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
                          <span className="font-medium text-[var(--text-primary)] truncate">
                            {dept.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {results && results.folders.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Folders
                      </p>
                      {results.folders.map((folder) => (
                        <button
                          key={folder.id}
                          onClick={() => handleSelectFolder(folder)}
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Folder className="h-4 w-4 text-amber-500 shrink-0" />
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {folder.name}
                            </span>
                          </span>
                          {folder.departments?.name && (
                            <span className="text-xs text-[var(--text-muted)] shrink-0">
                              {folder.departments.name}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {results && results.files.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Documents
                      </p>
                      {results.files.map((file) => (
                        <button
                          key={file.id}
                          onClick={() => handleSelectFile(file)}
                          className="w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <FileIcon fileType={file.file_type} className="h-4 w-4" />
                            <span className="min-w-0">
                              <span className="block font-medium text-[var(--text-primary)] truncate">
                                {file.name}
                              </span>
                              <span className="block text-xs text-[var(--text-muted)] truncate">
                                {file.departments?.name}
                                {file.folders?.name ? ` / ${file.folders.name}` : ''}
                              </span>
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Simple Nav & Theme Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onNavigate('departments')}
            className="hidden lg:inline-flex rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
          >
            Departments
          </button>
          <button
            onClick={() => onNavigate('recent')}
            className="hidden lg:inline-flex rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
          >
            Recent
          </button>
          <button
            onClick={onToggleTheme}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
