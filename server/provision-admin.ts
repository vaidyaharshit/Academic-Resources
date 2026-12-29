import { supabaseAdmin, isSupabaseConfigured } from './config/supabase.js';

async function provisionAdmin() {
  if (!isSupabaseConfigured || !supabaseAdmin) {
    console.error('ERROR: Supabase is not configured in .env.');
    process.exit(1);
  }

  const email = (process.env.ADMIN_EMAIL || process.argv[2] || '').trim().toLowerCase();
  const password = (process.env.ADMIN_PASSWORD || process.argv[3] || '').trim();
  const fullName = (
    process.env.ADMIN_FULL_NAME ||
    process.argv[4] ||
    'Repository Administrator'
  ).trim();

  if (!email || !password || password.length < 8) {
    console.error(
      'Usage: ADMIN_EMAIL=<email> ADMIN_PASSWORD=<min-8-chars> npm run provision:admin'
    );
    process.exit(1);
  }

  // 1. Enforce single-admin rule before provisioning
  const { data: existingAdmin, error: checkErr } = await supabaseAdmin
    .from('profiles')
    .select('id, email')
    .eq('role', 'admin')
    .maybeSingle();

  if (checkErr) {
    console.error('Failed to check existing admin:', checkErr.message);
    process.exit(1);
  }

  if (existingAdmin) {
    console.error(
      `ERROR: Single-admin policy enforced. An administrator already exists (${existingAdmin.email}).`
    );
    process.exit(1);
  }

  // 2. Check if Auth user already exists (e.g. from an earlier interrupted run)
  let targetUserId: string | null = null;
  let page = 1;
  while (!targetUserId) {
    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (listErr) {
      console.error('Failed to inspect existing Auth users:', listErr.message);
      process.exit(1);
    }
    const match = listData.users.find((u) => (u.email || '').toLowerCase() === email);
    if (match) {
      targetUserId = match.id;
      console.log(`Found existing Supabase Auth user for ${email}; completing admin provisioning...`);
      await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      break;
    }
    if (listData.users.length < 100) break;
    page++;
  }

  // 3. Create Auth user only if not already present
  if (!targetUserId) {
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createErr || !created.user) {
      console.error('Failed to create admin user in Supabase Auth:', createErr?.message);
      process.exit(1);
    }
    targetUserId = created.user.id;
  }

  // 4. Assign admin role in profiles (protected by service_role & single-admin DB index)
  const { error: upsertErr } = await supabaseAdmin.from('profiles').upsert(
    {
      id: targetUserId,
      email,
      full_name: fullName,
      role: 'admin',
    },
    { onConflict: 'id' }
  );

  if (upsertErr) {
    console.error('Failed to assign admin role in profiles:', upsertErr.message);
    process.exit(1);
  }

  console.log(`Single administrator account provisioned successfully for: ${email}`);
}

provisionAdmin().catch((err) => {
  console.error('Provisioning error:', err);
  process.exit(1);
});
