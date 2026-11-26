import { useEffect, useState } from "react";
import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { cn, uid } from "../../lib/utils";

interface NoteEntry {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

const NOTES_KEY = "tab_os_notes_v1";

function loadNotes(): NoteEntry[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NoteEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: "note_welcome",
      title: "Quick Note",
      body: "",
      updatedAt: Date.now(),
    },
  ];
}

export function NotesApp({ lang }: { lang: "fa" | "en" }) {
  const [notes, setNotes] = useState<NoteEntry[]>(loadNotes);
  const [activeId, setActiveId] = useState<string>(() => notes[0]?.id || "");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  const active = notes.find((n) => n.id === activeId) || notes[0];

  const createNote = () => {
    const created: NoteEntry = {
      id: uid("note"),
      title: lang === "fa" ? "یادداشت جدید" : "Untitled Note",
      body: "",
      updatedAt: Date.now(),
    };
    setNotes((prev) => [created, ...prev]);
    setActiveId(created.id);
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (next.length === 0) {
        const fresh: NoteEntry = {
          id: uid("note"),
          title: lang === "fa" ? "یادداشت جدید" : "Untitled Note",
          body: "",
          updatedAt: Date.now(),
        };
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) setActiveId(next[0].id);
      return next;
    });
  };

  const updateActive = (patch: Partial<NoteEntry>) => {
    if (!active) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === active.id ? { ...n, ...patch, updatedAt: Date.now() } : n
      )
    );
  };

  const copyActive = () => {
    if (!active) return;
    navigator.clipboard?.writeText(`${active.title}\n\n${active.body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      dir={lang === "fa" ? "rtl" : "ltr"}
      className="flex h-full min-h-0 flex-col sm:flex-row"
    >
      {/* Sidebar List */}
      <div className="glass-scroll flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-white/10 p-2 sm:w-44 sm:flex-col sm:overflow-y-auto sm:border-e sm:border-b-0">
        <button
          type="button"
          onClick={createNote}
          className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-bold text-glass-primary hover:bg-white/20 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 accent-text" />
          <span>{lang === "fa" ? "یادداشت جدید" : "New Note"}</span>
        </button>

        {notes.map((n) => (
          <div
            key={n.id}
            onClick={() => setActiveId(n.id)}
            className={cn(
              "group flex min-h-9 shrink-0 items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
              active?.id === n.id
                ? "bg-white/18 font-bold text-glass-primary"
                : "text-glass-secondary hover:bg-white/8"
            )}
          >
            <span className="max-w-[110px] truncate">{n.title || "..."}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteNote(n.id);
              }}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-rose-400 opacity-0 hover:bg-rose-500/20 group-hover:opacity-100 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Editor */}
      {active && (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="mb-2 flex items-center gap-2">
            <input
              type="text"
              value={active.title}
              onChange={(e) => updateActive({ title: e.target.value })}
              placeholder={lang === "fa" ? "عنوان..." : "Title..."}
              className="w-full bg-transparent text-sm font-extrabold text-glass-primary outline-none placeholder:text-glass-muted"
            />
            <button
              type="button"
              onClick={copyActive}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-glass-muted hover:bg-white/10 hover:text-glass-primary cursor-pointer"
              title="Copy"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          <textarea
            value={active.body}
            onChange={(e) => updateActive({ body: e.target.value })}
            placeholder={
              lang === "fa"
                ? "یادداشت خود را اینجا بنویسید (ذخیره خودکار)..."
                : "Write anything here (auto-saved)..."
            }
            className="glass-scroll min-h-0 flex-1 resize-none bg-transparent text-xs leading-relaxed text-glass-primary outline-none placeholder:text-glass-muted"
          />
        </div>
      )}
    </div>
  );
}
