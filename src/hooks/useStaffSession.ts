import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { checkStaffAccess } from "../services/auth";

export type StaffStatus = "loading" | "signed-out" | "authorised" | "not-authorised";

export function useStaffSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<StaffStatus>("loading");

  useEffect(() => {
    let active = true;

    const resolve = async (nextSession: Session | null) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession) {
        setStatus("signed-out");
        return;
      }
      try {
        const allowed = await checkStaffAccess(nextSession.user.id);
        if (active) setStatus(allowed ? "authorised" : "not-authorised");
      } catch {
        if (active) setStatus("not-authorised");
      }
    };

    supabase.auth.getSession().then(({ data }) => resolve(data.session));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setStatus("loading");
      (async () => {
        await resolve(nextSession);
      })();
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { session, status };
}
