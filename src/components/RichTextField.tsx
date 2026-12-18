import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Bold, Italic, Underline, List } from "lucide-react";
import { domToMarkdown, domToRuns, markdownToHtml, runsToMarkdown } from "@/lib/rich-text";

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  minHeight?: number;
  showBullet?: boolean;
  toolbarEnd?: ReactNode;
};

/**
 * Text box that formats like a word processor: select text and press Bold or
 * Italic or Underline (or Ctrl/Cmd+B / I / U); with nothing selected the button
 * switches the style on for what is typed next.
 */
export function RichTextField({
  value,
  onChange,
  label,
  placeholder,
  minHeight = 120,
  showBullet = false,
  toolbarEnd,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastValue = useRef<string | null>(null);
  const [active, setActive] = useState({ bold: false, italic: false, underline: false });
  const [empty, setEmpty] = useState(value === "");

  // Redraw only when the text changed somewhere else (AI, undo, import), so typing keeps its cursor.
  useEffect(() => {
    const el = editorRef.current;
    if (!el || lastValue.current === value) return;
    el.innerHTML = markdownToHtml(value);
    lastValue.current = value;
    setEmpty(value === "");
  }, [value]);

  const refreshActive = useCallback(() => {
    const el = editorRef.current;
    const sel = document.getSelection();
    if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode)) {
      setActive((prev) => (prev.bold || prev.italic || prev.underline ? { bold: false, italic: false, underline: false } : prev));
      return;
    }
    const next = {
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
    };
    setActive((prev) => (prev.bold === next.bold && prev.italic === next.italic && prev.underline === next.underline ? prev : next));
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refreshActive);
    return () => document.removeEventListener("selectionchange", refreshActive);
  }, [refreshActive]);

  const emit = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const next = domToMarkdown(el);
    setEmpty(next === "");
    if (next === lastValue.current) return;
    lastValue.current = next;
    onChange(next);
  }, [onChange]);

  const run = (command: "bold" | "italic" | "underline") => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement !== el) el.focus();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command);
    emit();
    refreshActive();
  };

  const insertBullet = () => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement !== el) el.focus();
    const sel = document.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const before = document.createRange();
    before.selectNodeContents(el);
    const caret = sel.getRangeAt(0);
    before.setEnd(caret.startContainer, caret.startOffset);
    const textBefore = runsToMarkdown(domToRuns(before.cloneContents()));
    if (textBefore !== "" && !textBefore.endsWith("\n")) document.execCommand("insertLineBreak");
    document.execCommand("insertText", false, "• ");
    emit();
  };

  const buttonClass = (on: boolean) =>
    `w-9 h-9 rounded-lg flex items-center justify-center transition ${
      on ? "bg-[#5B45FF] text-white" : "text-[#18152B] hover:bg-white"
    }`;

  return (
    <div className="rounded-xl bg-[#F3F2F7] border border-transparent focus-within:border-[#5B45FF] transition">
      <div className="flex items-center justify-between gap-2 flex-wrap px-2 py-1.5 border-b border-slate-200">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bold"
            aria-pressed={active.bold}
            title="Bold (Ctrl/Cmd+B)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run("bold")}
            className={buttonClass(active.bold)}
          >
            <Bold className="w-4 h-4" strokeWidth={2.75} />
          </button>
          <button
            type="button"
            aria-label="Italic"
            aria-pressed={active.italic}
            title="Italic (Ctrl/Cmd+I)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run("italic")}
            className={buttonClass(active.italic)}
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Underline"
            aria-pressed={active.underline}
            title="Underline (Ctrl/Cmd+U)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run("underline")}
            className={buttonClass(active.underline)}
          >
            <Underline className="w-4 h-4" />
          </button>
          {showBullet && (
            <button
              type="button"
              aria-label="Bullet point"
              title="Add a bullet point"
              onMouseDown={(e) => e.preventDefault()}
              onClick={insertBullet}
              className={buttonClass(false)}
            >
              <List className="w-4 h-4" />
            </button>
          )}
        </div>
        {toolbarEnd}
      </div>
      <div className="relative">
        {empty && placeholder && (
          <div className="absolute inset-0 px-3.5 py-3 text-sm leading-relaxed text-slate-400 pointer-events-none whitespace-pre-wrap">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onInput={emit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.execCommand("insertLineBreak");
              return;
            }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") {
              e.preventDefault();
              run("underline");
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const lines = e.clipboardData.getData("text/plain").replace(/\r/g, "").split("\n");
            lines.forEach((line, index) => {
              if (index > 0) document.execCommand("insertLineBreak");
              if (line) document.execCommand("insertText", false, line);
            });
          }}
          onDrop={(e) => e.preventDefault()}
          style={{ minHeight }}
          className="relative px-3.5 py-3 text-sm leading-relaxed text-[#18152B] whitespace-pre-wrap break-words outline-hidden"
        />
      </div>
    </div>
  );
}
