import { createClient } from "@/lib/supabase/client";

// Short video/audio clips on options (≤30s, ≤20MB), uploaded to the
// creator's own folder in comparison-media.
export const MAX_CLIP_SECONDS = 30;
export const MAX_CLIP_BYTES = 20 * 1024 * 1024;

export function clipKind(file: File): "video" | "audio" | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

export function clipDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    const url = URL.createObjectURL(file);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(el.duration);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(Number.NaN);
    };
    el.src = url;
  });
}

export async function uploadClip(file: File): Promise<string> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const ext = file.name.split(".").pop() || (file.type.startsWith("video/") ? "mp4" : "m4a");
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("comparison-media").upload(path, file, { contentType: file.type });
  if (error) throw new Error("Couldn't upload your clip - try a shorter or smaller one.");
  return supabase.storage.from("comparison-media").getPublicUrl(path).data.publicUrl;
}
