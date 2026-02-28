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

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response('Unauthorized', {
        status: 401,
        headers: corsHeaders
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
      console.error('[reset-password] Error verifying user:', userError)
      return new Response('Unauthorized', {
        status: 401,
        headers: corsHeaders
      })
    }

    // Check if user is admin
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profileError || !profile || profile.role !== 'admin') {
      console.error('[reset-password] User is not admin:', profileError)
      return new Response('Forbidden - Admin access required', {
        status: 403,
        headers: corsHeaders
      })
    }

    const { userId, newPassword } = await req.json()

    if (!userId || !newPassword) {
      return new Response('Missing required fields: userId, newPassword', {
        status: 400,
        headers: corsHeaders
      })
    }

    if (newPassword.length < 6) {
      return new Response('Password must be at least 6 characters', {
        status: 400,
        headers: corsHeaders
      })
    }

    console.log('[reset-password] Resetting password for user:', userId)

    // Update user password with admin API
    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword
    })

    if (updateError) {
      console.error('[reset-password] Error updating password:', updateError)
      return new Response(updateError.message, {
        status: 400,
        headers: corsHeaders
      })
    }

    console.log('[reset-password] Password reset successfully:', userId)

    return new Response(
      JSON.stringify({
        success: true,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('[reset-password] Unexpected error:', error)
    return new Response('Internal server error', {
      status: 500,
      headers: corsHeaders
    })
  }
})