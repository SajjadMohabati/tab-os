import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { uid } from "../../lib/utils";

interface StickyItem {
  id: string;
  text: string;
  color: string;
}

const STICKY_KEY = "tab_os_stickies_v1";
const COLORS = [
  { id: "amber", bg: "rgba(250, 204, 21, 0.22)", border: "rgba(250, 204, 21, 0.45)" },
  { id: "mint", bg: "rgba(52, 211, 153, 0.20)", border: "rgba(52, 211, 153, 0.42)" },
  { id: "sky", bg: "rgba(56, 189, 248, 0.20)", border: "rgba(56, 189, 248, 0.42)" },
  { id: "rose", bg: "rgba(251, 113, 133, 0.20)", border: "rgba(251, 113, 133, 0.42)" },
  { id: "violet", bg: "rgba(167, 139, 250, 0.22)", border: "rgba(167, 139, 250, 0.44)" },
];

function loadStickies(): StickyItem[] {
  try {
    const raw = localStorage.getItem(STICKY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StickyItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: "st_1",
      text: "",
      color: "amber",
    },
  ];
}

export function StickyNotesApp({ lang }: { lang: "fa" | "en" }) {
  const [items, setItems] = useState<StickyItem[]>(loadStickies);

  useEffect(() => {
    try {
      localStorage.setItem(STICKY_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addSticky = (colorId: string) => {
    setItems((prev) => [{ id: uid("st"), text: "", color: colorId }, ...prev]);
  };

  return (
    <div
      dir={lang === "fa" ? "rtl" : "ltr"}
      className="flex h-full min-h-0 flex-col p-3"
    >
      {/* Quick Colored Add Bar */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-glass-muted">
          {lang === "fa" ? "افزودن یادداشت چسبان:" : "New Sticky:"}
        </span>
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => addSticky(c.id)}
              style={{ backgroundColor: c.border }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-slate-950 transition-transform hover:scale-110 cursor-pointer"
              title="Add"
            >
              <Plus className="h-3 w-3 stroke-[3]" />
            </button>
          ))}
        </div>
      </div>

      <div className="glass-scroll grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2">
        {items.map((st) => {
          const palette = COLORS.find((c) => c.id === st.color) || COLORS[0];
          return (
            <div
              key={st.id}
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.border,
              }}
              className="group relative flex min-h-[120px] flex-col rounded-2xl border p-2.5"
            >
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => prev.filter((i) => i.id !== st.id))
                }
                className="absolute end-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/25 text-white/80 opacity-0 transition-opacity hover:bg-rose-500/80 group-hover:opacity-100 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
              <textarea
                value={st.text}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((i) =>
                      i.id === st.id ? { ...i, text: e.target.value } : i
                    )
                  )
                }
                placeholder={
                  lang === "fa" ? "یادداشت سریع..." : "Quick sticky note..."
                }
                className="glass-scroll h-full w-full flex-1 resize-none bg-transparent pe-6 text-xs leading-relaxed text-glass-primary outline-none placeholder:text-glass-muted"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
