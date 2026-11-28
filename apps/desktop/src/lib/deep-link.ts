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
    console.log("[deep-link] received URLs:", urls.length);
    for (const rawUrl of urls) {
      const scheme = rawUrl.split(":")[0];
      console.log("[deep-link] scheme:", scheme);
      const invitation = parseInvitationUrl(rawUrl);
      console.log("[deep-link] parsed invitation:", invitation !== null);

      if (invitation) {
        onInvitation(invitation.token);
      }
    }
  };

  console.log("[deep-link] registering onOpenUrl listener");
  const unlisten = await onOpenUrl(handleUrls);
  console.log("[deep-link] listener registered");

  const currentUrls = await getCurrent();
  console.log("[deep-link] startup URLs:", currentUrls?.length ?? 0);

  if (currentUrls) {
    handleUrls(currentUrls);
  }

  return unlisten;
}
