import { ImageResponse } from "next/og";

const GREEN = "#0b6e4f";

/**
 * The ShelfWatch mark (shelf lines + dot) as a PNG, generated at build time.
 * `maskable` fills the whole square so Android can crop it into any shape.
 */
export function brandIcon(size: number, { maskable = false } = {}) {
  const pad = maskable ? size * 0.22 : size * 0.16;
  const inner = size - pad * 2;
  const bar = Math.max(2, Math.round(inner * 0.1));
  const radius = maskable ? 0 : Math.round(size * 0.22);
  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          background: GREEN,
          borderRadius: radius,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: pad,
          gap: inner * 0.12,
        }}
      >
        <div style={{ height: bar, width: inner, background: "#fff", borderRadius: bar }} />
        <div style={{ height: bar, width: inner, background: "#fff", borderRadius: bar }} />
        <div style={{ display: "flex", alignItems: "center", gap: inner * 0.14 }}>
          <div style={{ height: bar, width: inner * 0.56, background: "#fff", borderRadius: bar }} />
          <div style={{ height: bar * 1.6, width: bar * 1.6, background: "#fff", borderRadius: bar }} />
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
