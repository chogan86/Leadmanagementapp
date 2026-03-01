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
      console.error('[delete-user] Error verifying user:', userError)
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
      console.error('[delete-user] User is not admin:', profileError)
      return new Response(JSON.stringify({ error: 'Forbidden - Admin access required' }), {
        status: 403,
        headers: jsonHeaders
      })
    }

    const { userId } = await req.json()

    if (!userId) {
      return new Response(JSON.stringify({ error: 'Missing required field: userId' }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    console.log('[delete-user] Deleting user:', userId)

    // Prevent deleting yourself
    if (userId === user.id) {
      return new Response(JSON.stringify({ error: 'Cannot delete your own account' }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    // Delete user with admin API (this will cascade to profiles)
    const { error: deleteError } = await supabase.auth.admin.deleteUser(userId)

    if (deleteError) {
      // If user not found, it might be an orphaned profile. 
      // We should try to delete the profile directly to clean up.
      if (deleteError.status === 404 || deleteError.message.includes('User not found')) {
        console.warn('[delete-user] User not found in auth, attempting to clean up orphaned profile:', userId)
        
        // Delete from profiles table directly
        const { error: profileDeleteError } = await supabase
          .from('profiles')
          .delete()
          .eq('id', userId)

        if (profileDeleteError) {
           console.error('[delete-user] Error cleaning up profile:', profileDeleteError)
           return new Response(JSON.stringify({ error: 'Failed to delete orphaned profile: ' + profileDeleteError.message }), {
             status: 500,
             headers: jsonHeaders
           })
        }
        
        console.log('[delete-user] Orphaned profile cleaned up successfully:', userId)
        return new Response(
          JSON.stringify({
            success: true,
            message: "Orphaned profile cleaned up"
          }),
          {
            headers: jsonHeaders
          }
        )
      }

      console.error('[delete-user] Error deleting user:', deleteError)
      return new Response(JSON.stringify({ error: deleteError.message }), {
        status: 400,
        headers: jsonHeaders
      })
    }

    console.log('[delete-user] User deleted successfully:', userId)

    return new Response(
      JSON.stringify({
        success: true,
      }),
      {
        headers: jsonHeaders
      }
    )

  } catch (error) {
    console.error('[delete-user] Unexpected error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: jsonHeaders
    })
  }
})