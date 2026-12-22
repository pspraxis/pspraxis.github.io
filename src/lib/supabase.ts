import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PROFILE } from "@/lib/profile";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes("your-project.supabase.co");

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export const ADMIN_EMAIL =
  process.env.NEXT_PUBLIC_ADMIN_EMAIL || PROFILE.email;

export type ContentTargetType = "project" | "article" | "poem";

export interface CommentRecord {
  id: string;
  content_type: ContentTargetType;
  slug: string;
  user_id: string;
  author_name: string;
  author_avatar: string | null;
  body: string;
  created_at: string;
}

export interface RatingRecord {
  id: string;
  content_type: ContentTargetType;
  slug: string;
  user_id: string;
  stars: number;
}

export interface ContributionRecord {
  id: string;
  project_slug: string;
  user_id: string | null;
  contributor_name: string;
  contributor_email: string;
  title: string;
  proposal: string;
  area: "hardware" | "firmware" | "software" | "research" | "design";
  status: "pending" | "accepted" | "archived";
  created_at: string;
}

