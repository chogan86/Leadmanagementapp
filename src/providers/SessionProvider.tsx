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
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("[SessionProvider] Error fetching profile:", error);
    throw error;
  }
  console.log("[SessionProvider] Profile fetched:", data);
  return data as Profile | null;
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
    const p = await fetchProfile(user.id);
    setProfile(p);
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
        const p = await fetchProfile(nextSession.user.id);
        if (!active) return;
        
        // If profile is null, the user doesn't exist in the database
        // Sign them out to prevent hanging
        if (!p) {
          console.log("[SessionProvider] User has no profile, signing out");
          await supabase.auth.signOut();
          setSession(null);
          setProfile(null);
          return;
        }
        
        setProfile(p);
      } catch (err) {
        console.error("[SessionProvider] Error syncing profile:", err);
        if (!active) return;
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