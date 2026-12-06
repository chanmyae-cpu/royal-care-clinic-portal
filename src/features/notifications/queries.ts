import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { NotificationRow } from "@/types/database";

export async function getUserNotifications(userId: string): Promise<NotificationRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (data as NotificationRow[] | null) ?? [];
}
