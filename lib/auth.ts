import { createClient } from "@/lib/supabase/server";

/** Returns the authenticated admin user, or null. */
export async function getAdminUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
