export interface QuickNote {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

const NOTES_STORAGE_KEY = 'arh_quick_notes_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const STUDY_QUOTES = [
  'Small daily improvements over time lead to lasting mastery.',
  'Focus on understanding one concept deeply rather than rushing through ten.',
  'Consistency beats intensity when preparing for exams.',
  'Start with the hardest topic while your mind is freshest.',
  'Progress is built one focused 25-minute session at a time.',
  'Clarity comes from practice, not passive reading.',
  'Organize your study plan today so tomorrow feels effortless.',
];

export function getDailyQuote(dateKey = getLocalDateKey()): string {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % STUDY_QUOTES.length;
  }
  return STUDY_QUOTES[Math.abs(hash) % STUDY_QUOTES.length];
}

export function loadQuickNotes(): QuickNote[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as QuickNote[]) : [];
  } catch {
    return [];
  }
}

export function saveQuickNotes(notes: QuickNote[]): void {
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
}
