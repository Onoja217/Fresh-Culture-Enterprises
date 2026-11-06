import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { checkStaffAccess } from "../services/auth";

export type StaffStatus = "loading" | "signed-out" | "authorised" | "not-authorised";

export function useStaffSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [status, setStatus] = useState<StaffStatus>("loading");
  const sessionResolved = session !== undefined;
  const userId = session?.user.id ?? null;

  useEffect(() => {
    let active = true;
    let authEventReceived = false;

    // Keep this callback synchronous. Supabase auth callbacks should only update
    // local state; authorization queries run in the separate effect below.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      setSession(nextSession);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return;
      setSession(error ? null : data.session);
    }).catch(() => {
      if (active && !authEventReceived) setSession(null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!sessionResolved) {
      setStatus("loading");
      return () => {
        active = false;
      };
    }

    if (!userId) {
      setStatus("signed-out");
      return () => {
        active = false;
      };
    }

    setStatus("loading");
    void checkStaffAccess(userId)
      .then((allowed) => {
        if (active) setStatus(allowed ? "authorised" : "not-authorised");
      })
      .catch(() => {
        if (active) setStatus("not-authorised");
      });

    return () => {
      active = false;
    };
  }, [sessionResolved, userId]);

  return { session: session ?? null, status };
}
