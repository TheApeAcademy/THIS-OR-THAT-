"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_CATEGORIES, type NotificationCategoryKey } from "@/lib/notificationCategories";

export async function updateNotificationPrefsAction(mutedCategories: NotificationCategoryKey[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const mutedTypes = NOTIFICATION_CATEGORIES.filter((c) => mutedCategories.includes(c.key)).flatMap((c) => c.types);

  const { error } = await supabase
    .from("profiles")
    .update({ muted_notification_types: mutedTypes })
    .eq("id", user.id);
  if (error) throw error;

  revalidatePath("/notifications", "layout");
}
