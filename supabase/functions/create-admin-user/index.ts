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
    const password = 'Holden86!';

    // 1. Get the user by email
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
    const user = users.find(u => u.email === email);

    if (!user) {
        // Create if doesn't exist
        console.log('[create-admin-user] User not found, creating...');
        const { data: createData, error: createError } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: 'Chris', role: 'admin' }
        });
        if (createError) throw createError;
        
        // Create profile
        await supabase.from('profiles').insert({
            id: createData.user!.id,
            full_name: 'Chris',
            role: 'admin'
        });
        
        return new Response(JSON.stringify({ success: true, message: "User created" }), { headers: jsonHeaders });
    }

    // 2. Update password if exists
    console.log('[create-admin-user] User found, updating password...');
    const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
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

    return new Response(
      JSON.stringify({
        success: true,
        message: "User updated successfully"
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