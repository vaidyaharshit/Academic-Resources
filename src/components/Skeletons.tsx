export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-80 rounded-lg bg-[var(--bg-subtle)]" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
          >
            <div className="h-4 w-28 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-3 h-7 w-16 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-32 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
          >
            <div className="h-10 w-10 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="mt-4 h-4 w-44 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-2 h-3 w-28 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FolderListSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-20 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
          />
        ))}
      </div>
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] divide-y divide-[var(--border-color)]">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-14 px-4 flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="h-4 w-48 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
