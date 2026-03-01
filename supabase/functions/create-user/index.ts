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
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: jsonHeaders
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    // Verify the requesting user is an admin
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabase.auth.getUser(token)

    if (userError || !user) {
      console.error('[create-user] Error verifying user:', userError)
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: jsonHeaders
      })
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profileError || !profile || profile.role !== 'admin') {
      console.error('[create-user] User is not admin:', profileError)
      return new Response(JSON.stringify({ error: 'Forbidden - Admin access required' }), {
        status: 403,
        headers: jsonHeaders
      })
    }

    const { email, password, full_name, role } = await req.json()

    if (!email || !password || !role) {
      return new Response(JSON.stringify({ error: 'Missing required fields: email, password, role' }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    console.log('[create-user] Creating user:', { email, role, full_name })

    // Create user with admin API
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: full_name || null,
      }
    })

    if (createError) {
      console.error('[create-user] Error creating user:', createError)
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    if (!userData.user) {
      console.error('[create-user] No user data returned')
      return new Response(JSON.stringify({ error: 'Failed to create user' }), {
        status: 500,
        headers: jsonHeaders
      })
    }

    // Try to create profile, if it already exists (due to trigger), update it instead
    const { error: profileInsertError } = await supabase
      .from('profiles')
      .upsert({
        id: userData.user.id,
        full_name: full_name || null,
        role: role,
      }, {
        onConflict: 'id'
      })

    if (profileInsertError) {
      console.error('[create-user] Error upserting profile:', profileInsertError)
      // Rollback: delete the user if profile creation fails
      await supabase.auth.admin.deleteUser(userData.user.id)
      return new Response(JSON.stringify({ error: 'Failed to create user profile' }), {
        status: 500,
        headers: jsonHeaders
      })
    }

    console.log('[create-user] User created successfully:', userData.user.id)

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          id: userData.user.id,
          email: userData.user.email,
        }
      }),
      {
        headers: jsonHeaders
      }
    )

  } catch (error) {
    console.error('[create-user] Unexpected error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: jsonHeaders
    })
  }
})