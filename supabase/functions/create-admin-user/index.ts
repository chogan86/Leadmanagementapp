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

    console.log('[create-admin-user] Creating admin user...')

    // Create user with admin API
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email: 'admin@qepoxy.com',
      password: 'admin123',
      email_confirm: true,
      user_metadata: {
        full_name: 'Admin User',
        role: 'admin'
      }
    })

    if (createError) {
      console.error('[create-admin-user] Error creating user:', createError)
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    if (!userData.user) {
      console.error('[create-admin-user] No user data returned')
      return new Response(JSON.stringify({ error: 'Failed to create user' }), {
        status: 500,
        headers: jsonHeaders
      })
    }

    // Create profile
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: userData.user.id,
        full_name: 'Admin User',
        role: 'admin',
      })

    if (profileError) {
      console.error('[create-admin-user] Error creating profile:', profileError)
      // Rollback: delete the user if profile creation fails
      await supabase.auth.admin.deleteUser(userData.user.id)
      return new Response(JSON.stringify({ error: 'Failed to create user profile' }), {
        status: 500,
        headers: jsonHeaders
      })
    }

    console.log('[create-admin-user] Admin user created successfully:', userData.user.id)

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          id: userData.user.id,
          email: userData.user.email,
        },
        credentials: {
          email: 'admin@qepoxy.com',
          password: 'admin123'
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