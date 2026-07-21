import { supabase } from "../supabaseClient";

const MAX_SIZE_MB = 5;

/** Uploads a profile image to the `avatars` bucket and updates profiles.avatar_url. */
export async function uploadAvatar(userId, file) {
  if (!file) throw new Error("No file selected.");
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > MAX_SIZE_MB * 1024 * 1024) throw new Error(`Image must be under ${MAX_SIZE_MB}MB.`);

  const ext = file.name.split(".").pop();
  const path = `${userId}/avatar.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("avatars")
    .upload(path, file, { upsert: true, cacheControl: "3600" });
  if (uploadErr) throw uploadErr;

  const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(path);
  // Cache-bust so the new image shows immediately even if the filename is unchanged.
  const avatarUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`;

  const { error: updateErr } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", userId);
  if (updateErr) throw updateErr;

  return avatarUrl;
}
