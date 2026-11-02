import { useAsyncData } from "./useAsyncData";
import { fetchSiteSettings } from "../services/content";
import type { SiteSettings } from "../types/database";

export function useSiteSettings(): { settings: SiteSettings } {
  const { data } = useAsyncData<SiteSettings>(fetchSiteSettings, []);
  return { settings: data ?? {} };
}
