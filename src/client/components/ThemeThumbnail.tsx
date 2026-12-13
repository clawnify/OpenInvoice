import type { ThemeId } from "../../shared/types";

export function ThemeThumbnail({ themeId, accent }: { themeId: ThemeId; accent: string }) {
  const isDark = themeId === "mono-dark";
  const isWarm = themeId === "editorial-warm";
  const isGrid = themeId === "studio-grid";

  const bg = isDark ? "#0d0d0f" : isWarm ? "#fbfaf7" : "#ffffff";
  const fg = isDark ? "#f4f4f5" : "#111111";
  const muted = isDark ? "#52525b" : "#d4d4d8";
  const rule = isDark ? "#27272a" : "#e4e4e7";

  return (
    <div
      className="w-full aspect-[3/4] rounded border border-border overflow-hidden p-2 flex flex-col justify-between"
      style={{ backgroundColor: bg }}
    >
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <div className="w-5 h-1 rounded-full" style={{ backgroundColor: accent }} />
          <div className="w-4 h-1 rounded-full" style={{ backgroundColor: muted }} />
        </div>
        <div className="h-px w-full mb-1.5" style={{ backgroundColor: rule }} />
        {isGrid && (
          <div
            className="grid grid-cols-3 gap-0.5 p-0.5 rounded mb-1.5"
            style={{ border: `1px solid ${rule}` }}
          >
            <div className="h-1 rounded-xs" style={{ backgroundColor: muted }} />
            <div className="h-1 rounded-xs" style={{ backgroundColor: muted }} />
            <div className="h-1 rounded-xs" style={{ backgroundColor: muted }} />
          </div>
        )}
        <div className="space-y-1">
          <div className="h-1 w-3/4 rounded-full" style={{ backgroundColor: fg, opacity: 0.7 }} />
          <div className="h-1 w-1/2 rounded-full" style={{ backgroundColor: muted }} />
          <div className="h-1 w-2/3 rounded-full" style={{ backgroundColor: muted }} />
        </div>
      </div>
      <div className="flex items-end justify-between pt-1" style={{ borderTop: `1px solid ${rule}` }}>
        <div className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: fg, opacity: 0.8 }} />
        <div className="w-6 h-1.5 rounded-xs" style={{ backgroundColor: fg }} />
      </div>
    </div>
  );
}
