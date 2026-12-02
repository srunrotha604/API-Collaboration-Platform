import "./states.css";
import type { CSSProperties } from "react";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({
  width = "100%",
  height = "1em",
  borderRadius,
  className,
  style,
}: SkeletonProps) {
  return (
    <span
      className={["apihub-skeleton", className].filter(Boolean).join(" ")}
      style={{
        display: "block",
        width,
        height,
        borderRadius,
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

/** Pre-composed skeleton row: a short label + a wider value. */
export function SkeletonRow({ labelWidth = "30%", valueWidth = "60%" }: { labelWidth?: string; valueWidth?: string }) {
  return (
    <div style={{ display: "flex", gap: "12px", alignItems: "center", padding: "8px 0" }}>
      <Skeleton width={labelWidth} height="14px" />
      <Skeleton width={valueWidth} height="14px" />
    </div>
  );
}

/** Pre-composed card skeleton. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "16px", borderRadius: "10px", border: "1px solid var(--border, #e2e8f0)" }}>
      <Skeleton width="40%" height="16px" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} width={i % 2 === 0 ? "80%" : "60%"} height="13px" />
      ))}
    </div>
  );
}
