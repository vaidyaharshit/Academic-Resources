import { supabaseAdmin, STORAGE_BUCKET, isSupabaseConfigured } from './config/supabase.js';

const INITIAL_DEPARTMENTS = [
  {
    name: 'AIML Department',
    slug: 'aiml-department',
    icon: 'cpu',
    description: 'Artificial Intelligence & Machine Learning resources, notes, and papers',
  },
  {
    name: 'Computer Science Department',
    slug: 'computer-science-department',
    icon: 'code',
    description: 'Computer Science & Engineering study materials and lab files',
  },
  {
    name: 'Mechanical Department',
    slug: 'mechanical-department',
    icon: 'cog',
    description: 'Mechanical Engineering notes, question banks, and practicals',
  },
  {
    name: 'Information Technology Department',
    slug: 'information-technology-department',
    icon: 'network',
    description: 'Information Technology syllabus, assignments, and exam papers',
  },
  {
    name: 'Electrical Department',
    slug: 'electrical-department',
    icon: 'zap',
    description: 'Electrical Engineering circuit notes, manuals, and past papers',
  },
  {
    name: 'Civil Department',
    slug: 'civil-department',
    icon: 'building',
    description: 'Civil Engineering structural notes, drawings, and study materials',
  },
];

async function verify() {
  console.log('--- Academic Resource Hub: Supabase Verification ---');
  if (!isSupabaseConfigured || !supabaseAdmin) {
    console.error(
      'ERROR: Supabase credentials are missing or still set to placeholder values in .env / folder.env.'
    );
    process.exit(1);
  }

  const tables = ['departments', 'folders', 'files', 'starred_items', 'trash_items'] as const;
  let deptCount = 0;

  for (const table of tables) {
    const { count, error } = await supabaseAdmin
      .from(table)
      .select('*', { count: 'exact', head: true });
    if (error) {
      console.error(`Table "${table}" check FAILED:`, error.message);
      process.exit(1);
    }
    if (table === 'departments') deptCount = count ?? 0;
    console.log(`Table "${table}": OK (${count ?? 0} rows)`);
  }

  if (deptCount === 0) {
    console.log('Seeding 6 initial departments...');
    const { error: seedErr } = await supabaseAdmin
      .from('departments')
      .upsert(INITIAL_DEPARTMENTS, { onConflict: 'slug', ignoreDuplicates: true });
    if (seedErr) {
      console.error('Department seeding FAILED:', seedErr.message);
      process.exit(1);
    }
    console.log('Seeded 6 initial departments: OK');
  }

  const { data: bucket, error: bucketErr } = await supabaseAdmin.storage.getBucket(STORAGE_BUCKET);
  if (bucketErr || !bucket) {
    console.log(`Creating storage bucket "${STORAGE_BUCKET}"...`);
    const { error: createErr } = await supabaseAdmin.storage.createBucket(STORAGE_BUCKET, {
      public: true,
      fileSizeLimit: 52428800,
    });
    if (createErr) {
      console.error('Storage bucket creation FAILED:', createErr.message);
      process.exit(1);
    }
    console.log(`Storage bucket "${STORAGE_BUCKET}": CREATED (public=true, limit=50MB)`);
  } else {
    console.log(`Storage bucket "${STORAGE_BUCKET}": OK (public=${bucket.public})`);
  }

  console.log('All Supabase database and storage checks passed!');
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
