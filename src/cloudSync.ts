import { getAuthSession, initAuth } from "./auth";
import { exportEncryptedSnapshot, restoreEncryptedSnapshot } from "./storage";
import type { Data } from "./types";

const RECORD_TYPE = "encrypted-vault";

async function authenticatedClient() {
  const client = initAuth();
  if (!client) throw Error("Cloud backup is not configured. Add the Supabase URL and public anon key to the app build environment.");
  const session = await getAuthSession();
  if (!session) throw Error("Sign in before using cloud backup.");
  return { client, session };
}

/** Uploads only the local AES-GCM ciphertext. The cloud database never receives plaintext app records. */
export async function uploadEncryptedCloudBackup(data: Data): Promise<void> {
  const { client, session } = await authenticatedClient();
  const box = await exportEncryptedSnapshot(data);
  const { error } = await client.from("lifeos_records").upsert({
    user_id: session.user.id,
    record_type: RECORD_TYPE,
    payload: { format: "life-os-aes-gcm-v1", box },
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,record_type" });
  if (error) throw Error(`Cloud backup failed: ${error.message}`);
}

/** Explicit restore. This replaces local data only after the encrypted snapshot decrypts successfully. */
export async function restoreEncryptedCloudBackup(): Promise<Data> {
  const { client, session } = await authenticatedClient();
  const { data, error } = await client.from("lifeos_records")
    .select("payload,updated_at")
    .eq("user_id", session.user.id)
    .eq("record_type", RECORD_TYPE)
    .maybeSingle();
  if (error) throw Error(`Cloud backup could not be read: ${error.message}`);
  if (!data?.payload?.box) throw Error("No encrypted cloud backup exists for this account yet.");
  return restoreEncryptedSnapshot(data.payload.box);
}
