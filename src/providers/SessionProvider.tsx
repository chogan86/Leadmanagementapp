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
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

async function fetchProfile(userId: string): Promise<Profile | null> {
  console.log("[SessionProvider] Fetching profile for user:", userId);
  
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

  const user = session?.user ?? null;

  const refreshProfile = async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    try {
      const p = await fetchProfile(user.id);
      setProfile(p);
    } catch (error) {
      console.error("[SessionProvider] Error refreshing profile:", error);
      setProfile(null);
    }
  };

  useEffect(() => {
    let active = true;

    const syncFromSession = async (nextSession: Session | null) => {
      console.log("[SessionProvider] Syncing session:", !!nextSession);
      setSession(nextSession);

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
            // Only sign out if we really can't create a profile
            console.log("[SessionProvider] Error creating profile, signing out");
            await supabase.auth.signOut();
            setSession(null);
            setProfile(null);
            return;
          }
          
          // Try fetching again
          p = await fetchProfile(nextSession.user.id);
        }

        if (!active) return;
        
        // If still no profile, then we have a problem
        if (!p) {
          console.log("[SessionProvider] User still has no profile after creation attempt, signing out");
          await supabase.auth.signOut();
          setSession(null);
          setProfile(null);
          return;
        }
        
        setProfile(p);
      } catch (err) {
        console.error("[SessionProvider] Error syncing profile:", err);
        if (!active) return;
        
        // If there's an error fetching the profile, sign out
        console.log("[SessionProvider] Error fetching profile, signing out");
        await supabase.auth.signOut();
        setSession(null);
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
    () => ({ session, user, profile, loading, refreshProfile, signOut }),
    [session, user, profile, loading],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}