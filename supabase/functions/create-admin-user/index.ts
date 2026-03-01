import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    console.log('[create-admin-user] Processing Chris user fix...')

    const email = 'chris@qepoxy.com.au';
    const password = 'password123'; // Simplified password to rule out complexity issues
    const testEmail = 'test@qepoxy.com.au';
    const testPassword = 'password123';

    // 1. Get the user by email (handling pagination to be safe)
    let user;
    let page = 1;
    const perPage = 50;
    
    while (!user) {
      const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({
        page: page,
        perPage: perPage
      });
      
      if (listError || !users || users.length === 0) break;
      
      user = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
      if (user) break;
      
      page++;
      // Safety break
      if (page > 10) break;
    }

    if (!user) {
        // Create if doesn't exist
        console.log('[create-admin-user] User not found in list, creating...');
        const { data: createData, error: createError } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: 'Chris', role: 'admin' }
        });
        
        if (createError) {
          console.error('[create-admin-user] Create error:', createError);
          return new Response(JSON.stringify({ error: createError.message }), { status: 400, headers: jsonHeaders });
        }
        
        // Create profile
        await supabase.from('profiles').insert({
            id: createData.user!.id,
            full_name: 'Chris',
            role: 'admin'
        });
        
        return new Response(JSON.stringify({ success: true, message: "User created" }), { headers: jsonHeaders });
    }

    // 2. User found - Update everything
    console.log('[create-admin-user] User found:', user.id);
    
    // Check if banned
    if (user.banned_until) {
      console.log('[create-admin-user] User is banned, unbanning...');
      await supabase.auth.admin.updateUserById(user.id, { ban_duration: "none" });
    }

    // Update password and metadata
    console.log('[create-admin-user] Updating password to:', password);
    const { data: updateData, error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
        password: password,
        email_confirm: true,
        user_metadata: { ...user.user_metadata, role: 'admin', full_name: 'Chris' }
    });

    if (updateError) {
        console.error('[create-admin-user] Update error:', updateError);
        return new Response(JSON.stringify({ error: updateError.message }), { status: 400, headers: jsonHeaders });
    }

    // 3. Ensure profile
    const { error: profileError } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: 'Chris',
        role: 'admin'
    });

    if (profileError) {
        console.error('[create-admin-user] Profile error:', profileError);
    }

    // 4. Create/Update Test User
    console.log('[create-admin-user] Ensuring test user exists...');
    const { data: { users: testUsers } } = await supabase.auth.admin.listUsers();
    const testUser = testUsers.find(u => u.email === testEmail);
    
    if (!testUser) {
        const { data: createTestData } = await supabase.auth.admin.createUser({
            email: testEmail,
            password: testPassword,
            email_confirm: true,
            user_metadata: { full_name: 'Test User', role: 'admin' }
        });
        if (createTestData.user) {
            await supabase.from('profiles').upsert({
                id: createTestData.user.id,
                full_name: 'Test User',
                role: 'admin'
            });
        }
    } else {
        await supabase.auth.admin.updateUserById(testUser.id, {
            password: testPassword,
            email_confirm: true
        });
        await supabase.from('profiles').upsert({
            id: testUser.id,
            full_name: 'Test User',
            role: 'admin'
        });
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "User updated successfully. Password reset to 'password123'. Created test user 'test@qepoxy.com.au'.",
        user: {
          id: user.id,
          email: user.email,
          updated_at: updateData.user.updated_at,
          last_sign_in_at: user.last_sign_in_at
        }
      }),
      {
        headers: jsonHeaders
      }
    )

  } catch (error) {
    console.error('[create-admin-user] Unexpected error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: jsonHeaders
    })
  }
})