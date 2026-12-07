"use client";

import "./HighlightedUrlInput.css";
import { useCallback, useEffect, useRef, useState } from "react";

// ── Parsing ────────────────────────────────────────────────────────────────

interface Segment {
  type: "text" | "var";
  key: string;
  raw: string;
  start: number;
  end: number;
}

function parseSegments(text: string): Segment[] {
  const result: Segment[] = [];
  const regex = /\{\{([^}]*)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      result.push({ type: "text", key: "", raw: text.slice(last, m.index), start: last, end: m.index });
    }
    result.push({ type: "var", key: m[1].trim(), raw: m[0], start: m.index, end: m.index + m[0].length });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    result.push({ type: "text", key: "", raw: text.slice(last), start: last, end: text.length });
  }
  return result;
}

// ── Measurement ────────────────────────────────────────────────────────────

function getCanvasFont(input: HTMLInputElement): string {
  const s = window.getComputedStyle(input);
  return `${s.fontStyle} ${s.fontWeight} ${s.fontSize}/${s.lineHeight} ${s.fontFamily}`;
}

function getCharIndexAtX(input: HTMLInputElement, clientX: number): number {
  const rect = input.getBoundingClientRect();
  const s = window.getComputedStyle(input);
  const relX = clientX - rect.left - parseFloat(s.paddingLeft) + input.scrollLeft;
  const text = input.value;
  if (!text) return 0;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  ctx.font = getCanvasFont(input);
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid)).width <= relX) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function getTokenAnchor(input: HTMLInputElement, tokenStart: number): { x: number; y: number } {
  const rect = input.getBoundingClientRect();
  const s = window.getComputedStyle(input);
  const paddingLeft = parseFloat(s.paddingLeft);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let offsetX = paddingLeft;
  if (ctx) {
    ctx.font = getCanvasFont(input);
    offsetX = paddingLeft + ctx.measureText(input.value.slice(0, tokenStart)).width - input.scrollLeft;
  }
  return {
    x: rect.left + Math.max(paddingLeft, Math.min(offsetX, rect.width - 8)),
    y: rect.bottom,
  };
}

// ── Types ──────────────────────────────────────────────────────────────────

interface CardState {
  segment: Segment;
  anchorX: number;
  anchorY: number;
  editValue: string;
  saving: boolean;
  saved: boolean;
  saveError: string | null;
  revealed: boolean;
}

export interface HighlightedUrlInputProps {
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  envVars: Record<string, string>;
  envVarKeys: Set<string>;
  activeEnvId: string | null;
  placeholder?: string;
  onUpdateVariable?: (key: string, value: string) => Promise<void>;
}

// ── Component ──────────────────────────────────────────────────────────────

export function HighlightedUrlInput({
  value,
  onChange,
  onKeyDown,
  envVars,
  envVarKeys,
  activeEnvId,
  placeholder,
  onUpdateVariable,
}: HighlightedUrlInputProps) {
  const hasActiveEnv = activeEnvId !== null;
  const inputRef = useRef<HTMLInputElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [card, setCard] = useState<CardState | null>(null);

  const segments = parseSegments(value);
  const hasVars = segments.some((s) => s.type === "var");

  function syncScroll() {
    if (inputRef.current && mirrorRef.current) {
      mirrorRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  }

  function getVarState(key: string): "resolved" | "secret" | "unresolved" {
    if (key in envVars) return "resolved";
    if (envVarKeys.has(key)) return "secret";
    return "unresolved";
  }

  function scheduleHide() {
    clearTimeout(hideTimerRef.current ?? undefined);
    hideTimerRef.current = setTimeout(() => setCard(null), 180);
  }

  function cancelHide() {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }

  function openCard(seg: Segment, input: HTMLInputElement) {
    const anchor = getTokenAnchor(input, seg.start);
    const isSecret = getVarState(seg.key) === "secret";
    setCard((prev) => {
      if (prev?.segment.key === seg.key) return { ...prev, saving: false };
      return {
        segment: seg,
        anchorX: anchor.x,
        anchorY: anchor.y,
        editValue: isSecret ? "" : (envVars[seg.key] ?? ""),
        saving: false,
        saved: false,
        saveError: null,
        revealed: false,
      };
    });
  }

  function handleMouseMove(e: React.MouseEvent<HTMLInputElement>) {
    if (!hasVars) return;
    const input = inputRef.current;
    if (!input) return;
    const idx = getCharIndexAtX(input, e.clientX);
    const seg = segments.find((s) => s.type === "var" && idx >= s.start && idx < s.end);
    if (seg?.type === "var") {
      cancelHide();
      if (card?.segment.key !== seg.key || card === null) {
        openCard(seg, input);
      }
    } else if (card !== null) {
      scheduleHide();
    }
  }

  function handleInputMouseLeave() {
    scheduleHide();
  }

  async function handleSave() {
    if (!card || !onUpdateVariable) return;
    setCard((c) => c ? { ...c, saving: true, saveError: null, saved: false } : c);
    try {
      await onUpdateVariable(card.segment.key, card.editValue);
      setCard((c) => c ? { ...c, saving: false, saved: true } : c);
      setTimeout(() => setCard(null), 1200);
    } catch (err) {
      setCard((c) => c ? {
        ...c,
        saving: false,
        saveError: err instanceof Error ? err.message : "Failed to save.",
      } : c);
    }
  }

  // Close card on outside click
  useEffect(() => {
    if (!card) return;
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      if (!inputRef.current?.contains(target) && !cardRef.current?.contains(target)) {
        setCard(null);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [card]);

  // Update anchor when input scrolls
  const updateAnchor = useCallback(() => {
    if (!card || !inputRef.current) return;
    const anchor = getTokenAnchor(inputRef.current, card.segment.start);
    setCard((c) => c ? { ...c, anchorX: anchor.x, anchorY: anchor.y } : c);
  }, [card]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateAnchor);
    return () => el.removeEventListener("scroll", updateAnchor);
  }, [updateAnchor]);

  const isSecret = card ? getVarState(card.segment.key) === "secret" : false;
  const isUnresolved = card ? getVarState(card.segment.key) === "unresolved" : false;

  return (
    <div className="hui">
      {/* Mirror layer with colored segments */}
      <div ref={mirrorRef} className="hui__mirror" aria-hidden="true">
        {segments.map((seg, i) =>
          seg.type === "text"
            ? <span key={i} className="hui__plain">{seg.raw}</span>
            : <span key={i} className={`hui__var hui__var--${getVarState(seg.key)}`}>{seg.raw}</span>
        )}
        {/* Trailing space prevents mirror clipping on exact-width text */}
        {" "}
      </div>

      {/* Real input — transparent text, caret visible */}
      <input
        ref={inputRef}
        className="hui__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onScroll={syncScroll}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleInputMouseLeave}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        aria-label="Request URL"
      />

      {/* Hover card */}
      {card && (
        <div
          ref={cardRef}
          className="hui__card"
          style={{ left: card.anchorX, top: card.anchorY + 8 }}
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
        >
          <div className="hui__card-header">
            {isSecret && (
              <svg className="hui__card-lock" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            )}
            <span className="hui__card-key">{`{{${card.segment.key}}}`}</span>
            {isUnresolved && hasActiveEnv && (
              <span className="hui__card-badge hui__card-badge--warn">not defined</span>
            )}
            {!hasActiveEnv && (
              <span className="hui__card-badge hui__card-badge--warn">no env</span>
            )}
            {isSecret && (
              <span className="hui__card-badge hui__card-badge--blue">secret</span>
            )}
          </div>

          {hasActiveEnv ? (
            <>
              <div className="hui__card-field">
                <input
                  className="hui__card-input"
                  type={isSecret && !card.revealed ? "password" : "text"}
                  value={card.editValue}
                  onChange={(e) => setCard((c) => c ? { ...c, editValue: e.target.value, saved: false } : c)}
                  placeholder={
                    isSecret ? "Enter new secret value…"
                    : isUnresolved ? "Value (will be created)"
                    : "Variable value"
                  }
                  onKeyDown={(e) => { if (e.key === "Enter") void handleSave(); }}
                  autoFocus
                />
                {isSecret && (
                  <button
                    type="button"
                    className="hui__card-reveal"
                    onClick={() => setCard((c) => c ? { ...c, revealed: !c.revealed } : c)}
                    aria-label={card.revealed ? "Hide value" : "Reveal value"}
                  >
                    {card.revealed ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                )}
              </div>

              {card.saveError && <p className="hui__card-error">{card.saveError}</p>}

              <button
                type="button"
                className="hui__card-save"
                disabled={card.saving || card.saved || !card.editValue.trim()}
                onClick={() => void handleSave()}
              >
                {card.saved
                  ? <><CheckIcon /> Saved</>
                  : card.saving ? "Saving…"
                  : isUnresolved ? "Create variable"
                  : "Update value"}
              </button>
            </>
          ) : (
            <p className="hui__card-no-env">
              Select an active environment to edit this variable.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Icons ──────────────────────────────────────────────────────────────────

function EyeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
