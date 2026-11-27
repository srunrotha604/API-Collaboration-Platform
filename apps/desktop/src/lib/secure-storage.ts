import { invoke } from "@tauri-apps/api/core";

export async function saveRefreshToken(
  token: string
): Promise<void> {
  await invoke("save_refresh_token", { token });
}

export async function getRefreshToken(): Promise<string | null> {
  return invoke<string | null>("get_refresh_token");
}

export async function deleteRefreshToken(): Promise<void> {
  await invoke("delete_refresh_token");
}
