import {
  getCurrent,
  onOpenUrl,
} from "@tauri-apps/plugin-deep-link";

export interface InvitationDeepLink {
  token: string;
}

function parseInvitationUrl(
  rawUrl: string,
): InvitationDeepLink | null {
  try {
    const url = new URL(rawUrl);

    if (
      url.protocol !== "apihub:" ||
      url.hostname !== "invitations" ||
      url.pathname !== "/accept"
    ) {
      return null;
    }

    const token = url.searchParams.get("token");

    if (!token || token.length > 2048) {
      return null;
    }

    return { token };
  } catch {
    return null;
  }
}

export async function initializeDeepLinks(
  onInvitation: (token: string) => void,
) {
  const handleUrls = (urls: string[]) => {
    for (const rawUrl of urls) {
      const invitation = parseInvitationUrl(rawUrl);

      if (invitation) {
        onInvitation(invitation.token);
      }
    }
  };

  const unlisten = await onOpenUrl(handleUrls);

  const currentUrls = await getCurrent();

  if (currentUrls) {
    handleUrls(currentUrls);
  }

  return unlisten;
}
