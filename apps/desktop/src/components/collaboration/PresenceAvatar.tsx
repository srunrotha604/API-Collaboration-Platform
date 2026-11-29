import type { WorkspaceMemberPresence } from "../../collaboration/presence.types";

interface Props {
  member: WorkspaceMemberPresence;
  size?: number;
}

function hashColor(str: string): string {
  const hues = [210, 265, 340, 160, 30, 190, 300, 50];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  const hue = hues[hash % hues.length];
  return `hsl(${hue}, 60%, 55%)`;
}

function initials(member: WorkspaceMemberPresence): string {
  const name = member.displayName || member.email;
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function PresenceAvatar({ member, size = 26 }: Props) {
  const bg = hashColor(member.userId);
  const label = `${member.displayName || member.email} (online)`;

  return (
    <div
      className="presence-avatar"
      style={{ width: size, height: size, background: bg, fontSize: size * 0.38 }}
      title={label}
      aria-label={label}
      role="img"
    >
      {initials(member)}
      <span className="presence-avatar__dot" aria-hidden />
    </div>
  );
}
