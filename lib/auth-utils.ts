import { createClient } from "@/utils/supabase/server";
import { logger } from "@/lib/logger";
import { profileRepository } from "@/lib/db/profile-repository";
import { ADMIN_EMAIL } from "@/lib/constants";

function shouldSuppressAuthWarning(err: unknown): boolean {
  if (err instanceof Error) {
    const dynamicDigest = (err as Error & { digest?: string }).digest;
    return (
      err.message === "Request timed out" ||
      dynamicDigest === "DYNAMIC_SERVER_USAGE" ||
      err.message.includes("Dynamic server usage:")
    );
  }

  return false;
}

/**
 * Checks if the current user is authenticated and returns their user object.
 * Returns null if not authenticated.
 */
export async function requireAuth() {
  try {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  } catch (err: unknown) {
    if (!shouldSuppressAuthWarning(err)) {
      logger.warn("requireAuth failed with error:", err);
    }
    return null;
  }
}

/**
 * Checks if the current user is an admin.
 * Returns false if not authenticated or not admin.
 * Recognizes ADMIN_EMAIL and profiles / app_metadata with role === 'admin'.
 */
export async function requireAdmin(): Promise<boolean> {
  try {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return false;

    // Ensure email is confirmed in production
    if (!user.email_confirmed_at && process.env.NODE_ENV === "production") {
      return false;
    }

    if (ADMIN_EMAIL && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return true;

    // Check app_metadata first (server-only controlled in Supabase auth)
    if (user.app_metadata?.role === "admin") return true;

    // Check app_metadata first (server-only controlled in Supabase auth)
    if (user.app_metadata?.role === "admin") return true;

    const profile = await profileRepository.getProfileFields(supabase, user.id, "role");

    return profile?.role === "admin";
  } catch (err: unknown) {
    if (!shouldSuppressAuthWarning(err)) {
      logger.warn("requireAdmin failed with error:", err);
    }
    return false;
  }
}
