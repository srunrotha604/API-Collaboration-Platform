import "./WorkspacePresence.css";
import { useRequestActivity } from "../../contexts/PresenceContext";
import { useAuth } from "../../app/providers/AuthProvider";

interface Props {
  requestId: string;
}

export function TypingIndicator({ requestId }: Props) {
  const { user } = useAuth();
  const activities = useRequestActivity(requestId);

  // Filter out own activity — only show others
  const others = activities.filter((a) => a.userId !== user?.userId);

  if (others.length === 0) return null;

  const typingPeople = others.filter((a) => a.activity === "Typing");
  const editingPeople = others.filter((a) => a.activity === "Editing");

  function names(list: typeof others): string {
    if (list.length === 1) return list[0].displayName;
    if (list.length === 2)
      return `${list[0].displayName} and ${list[1].displayName}`;
    return `${list.length} members`;
  }

  const parts: string[] = [];
  if (typingPeople.length > 0)
    parts.push(`${names(typingPeople)} ${typingPeople.length === 1 ? "is" : "are"} typing…`);
  if (editingPeople.length > 0)
    parts.push(`${names(editingPeople)} ${editingPeople.length === 1 ? "is" : "are"} editing`);

  return (
    <div className="typing-indicator" aria-live="polite" aria-atomic>
      <span className="typing-indicator__dots" aria-hidden>
        <span /><span /><span />
      </span>
      <span className="typing-indicator__text">{parts.join(" · ")}</span>
    </div>
  );
}
