import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type UserRole = "bdm" | "admin";

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string | null;
  created_at: string;
};

type SessionContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: Error | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchProfile(userId: string): Promise<Profile | null> {
  console.log("[SessionProvider] Fetching profile for user:", userId);
  
  // DEBUG: Try fetching ALL profiles to see what we can see
  const { data: allProfiles, error: allError } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .limit(5);
  
  console.log("[SessionProvider] DEBUG: Visible profiles:", allProfiles?.length, allProfiles);
  if (allError) console.error("[SessionProvider] DEBUG: Error fetching all profiles:", allError);
  
  // Add timeout to prevent hanging
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("Profile fetch timeout")), 5000);
  });

  try {
    const data = await Promise.race([
      supabase
        .from("profiles")
        .select("id, role, full_name, created_at")
        .eq("id", userId)
        .maybeSingle(),
      timeoutPromise,
    ]);

    if (data.error) {
      console.error("[SessionProvider] Error fetching profile:", data.error);
      throw data.error;
    }
    console.log("[SessionProvider] Profile fetched:", data.data);
    return data.data as Profile | null;
  } catch (error) {
    console.error("[SessionProvider] Profile fetch failed:", error);
    throw error;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const user = session?.user ?? null;

  const refreshProfile = async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    try {
      setError(null);
      const p = await fetchProfile(user.id);
      setProfile(p);
    } catch (error: any) {
      console.error("[SessionProvider] Error refreshing profile:", error);
      setError(error);
      setProfile(null);
    }
  };

  useEffect(() => {
    let active = true;

    const syncFromSession = async (nextSession: Session | null) => {
      console.log("[SessionProvider] Syncing session:", !!nextSession);
      setSession(nextSession);
      setError(null);

      if (!nextSession?.user) {
        setProfile(null);
        return;
      }

      try {
        let p = await fetchProfile(nextSession.user.id);
        
        // If profile is null, try to create one if it doesn't exist
        if (!p && active) {
          console.log("[SessionProvider] User has no profile, attempting to create one");
          const { error: insertError } = await supabase
            .from("profiles")
            .insert([
              { 
                id: nextSession.user.id, 
                role: 'bdm', // Default role
                full_name: nextSession.user.user_metadata?.full_name || nextSession.user.email?.split('@')[0] || 'User'
              }
            ]);
            
          if (insertError) {
            console.error("[SessionProvider] Failed to create profile:", insertError);
            
            // If the error is a duplicate key error (23505), it means the profile exists but we couldn't fetch it.
            // This is likely an RLS issue or a temporary fetch failure.
            // DO NOT sign out in this case.
            if (insertError.code === '23505') {
              console.log("[SessionProvider] Profile exists (duplicate key), but fetch returned null. Retrying fetch...");
              // Wait a bit and retry fetch
              await new Promise(resolve => setTimeout(resolve, 1000));
              p = await fetchProfile(nextSession.user.id);
            } else {
              // Even if creation fails, DO NOT sign out.
              // This allows debugging and prevents login loops.
              console.log("[SessionProvider] Error creating profile (not duplicate). NOT signing out to allow debugging.");
              // await supabase.auth.signOut();
              // setSession(null);
              // setProfile(null);
              // return;
            }
          } else {
            // Creation successful, try fetching again
            p = await fetchProfile(nextSession.user.id);
          }
        }

        if (!active) return;
        
        // If still no profile, then we have a problem
        if (!p) {
          console.log("[SessionProvider] User still has no profile after creation/retry attempt");
          setError(new Error("Profile not found. Please contact support."));
        }
        
        setProfile(p);
      } catch (err: any) {
        console.error("[SessionProvider] Error syncing profile:", err);
        if (!active) return;
        
        // DO NOT sign out on error
        // console.log("[SessionProvider] Error fetching profile, signing out");
        // await supabase.auth.signOut();
        // setSession(null);
        // setProfile(null);
        
        setError(err);
        setProfile(null);
      }
    };

    // Subscribe first so INITIAL_SESSION can still resolve loading even if getSession has issues.
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      console.log("[SessionProvider] Auth state changed:", event, !!nextSession);
      if (!active) return;

      await syncFromSession(nextSession);

      if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
        setLoading(false);
      }
    });

    (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) throw error;
        console.log("[SessionProvider] Initial session:", !!data.session);
        await syncFromSession(data.session ?? null);
      } catch (err) {
        console.error("[SessionProvider] Error getting initial session:", err);
        if (!active) return;
        setSession(null);
        setProfile(null);
      } finally {
        if (!active) return;
        setLoading(false);
      }
    })();

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const value = useMemo<SessionContextValue>(
    () => ({ session, user, profile, loading, error, refreshProfile, signOut }),
    [session, user, profile, loading, error],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}