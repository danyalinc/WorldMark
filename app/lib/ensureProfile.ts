import { supabase } from "@/app/lib/supabaseClient";

export async function ensureProfile(userId: string) {
  // Check if profile exists
  const { data: existing, error: selectError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (selectError) {
    console.error("Profile check error:", selectError);
    return;
  }

  if (existing) return;

  // Create a default username
  const username = `user_${userId.slice(0, 8)}`;

  const { error: insertError } = await supabase.from("profiles").insert([
    {
      id: userId,
      username,
    },
  ]);

  if (insertError) {
    console.error("Profile insert error:", insertError);
  }
}
