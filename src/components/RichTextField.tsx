import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bold,
  Italic,
  Underline,
  List,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link,
} from "lucide-react";
import {
  domToMarkdown,
  domToRuns,
  markdownToHtml,
  runsToMarkdown,
  safeLink,
} from "@/lib/rich-text";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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
  const [alignment, setAlignment] = useState("left");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [existingLink, setExistingLink] = useState(false);
  const linkRange = useRef<Range | null>(null);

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
      setActive((prev) =>
        prev.bold || prev.italic || prev.underline
          ? { bold: false, italic: false, underline: false }
          : prev,
      );
      return;
    }
    const next = {
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
    };
    setAlignment(
      document.queryCommandState("justifyFull")
        ? "justify"
        : document.queryCommandState("justifyCenter")
          ? "center"
          : document.queryCommandState("justifyRight")
            ? "right"
            : "left",
    );
    setActive((prev) =>
      prev.bold === next.bold && prev.italic === next.italic && prev.underline === next.underline
        ? prev
        : next,
    );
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

  const run = (
    command:
      | "bold"
      | "italic"
      | "underline"
      | "justifyLeft"
      | "justifyCenter"
      | "justifyRight"
      | "justifyFull",
  ) => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement !== el) el.focus();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command);
    emit();
    refreshActive();
  };

  const openLink = () => {
    const el = editorRef.current;
    const sel = document.getSelection();
    if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode) || !sel.rangeCount) return;
    const anchor = (
      sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode.parentElement
    )?.closest("a");
    const range = sel.getRangeAt(0).cloneRange();
    if (anchor && el.contains(anchor)) range.selectNodeContents(anchor);
    if (range.collapsed) {
      setLinkError("Select the text you want to link first.");
      return;
    }
    linkRange.current = range;
    setLinkUrl(anchor?.getAttribute("href") ?? "");
    setExistingLink(!!anchor);
    setLinkError("");
    setLinkOpen(true);
  };

  const applyLink = (remove = false) => {
    const href = safeLink(linkUrl);
    if (!remove && !href) {
      setLinkError("Enter a full https:// or http:// address, or a mailto: or tel: link.");
      return;
    }
    const el = editorRef.current;
    const range = linkRange.current;
    if (!el || !range || !el.contains(range.startContainer) || !el.contains(range.endContainer))
      return;
    el.focus();
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    document.execCommand(remove ? "unlink" : "createLink", false, href ?? "");
    el.querySelectorAll("a").forEach((a) => {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    });
    emit();
    setLinkOpen(false);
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
    `touch-target w-9 h-9 lg:w-8 lg:h-8 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary ${
      on
        ? "bg-brand-primary text-white shadow-2xs"
        : "text-slate-600 hover:text-[#18152B] hover:bg-white"
    }`;

  return (
    <div className="rounded-[10px] bg-white border border-slate-200 focus-within:border-brand-primary focus-within:ring-[3px] focus-within:ring-brand-primary/15 transition-[border-color,box-shadow]">
      <div className="flex items-center justify-between gap-2 flex-wrap px-2 py-1.5 border-b border-[#ECE7E4] bg-[#F3F2F7]/70 rounded-t-[9px]">
        <div className="flex items-center gap-1 flex-wrap">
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
          {(
            [
              ["left", "justifyLeft", AlignLeft],
              ["center", "justifyCenter", AlignCenter],
              ["right", "justifyRight", AlignRight],
              ["justify", "justifyFull", AlignJustify],
            ] as const
          ).map(([align, command, Icon]) => (
            <button
              key={align}
              type="button"
              aria-label={`Align ${align}`}
              title={`Align ${align}`}
              aria-pressed={alignment === align}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run(command)}
              className={buttonClass(alignment === align)}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
          <button
            type="button"
            aria-label="Insert or edit link"
            title="Insert or edit link (Ctrl/Cmd+K)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={openLink}
            className={buttonClass(false)}
          >
            <Link className="w-4 h-4" />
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
      {linkError && !linkOpen && (
        <p role="alert" className="px-3 py-1.5 text-xs text-rose-600">
          {linkError}
        </p>
      )}
      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            editorRef.current?.focus();
          }}
        >
          <DialogTitle>{existingLink ? "Edit link" : "Insert link"}</DialogTitle>
          <DialogDescription>Add an address for your selected resume text.</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
            className="space-y-4"
          >
            <label className="block text-sm font-medium">
              Link address
              <Input
                aria-label="Link address"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                autoFocus
              />
            </label>
            {linkError && (
              <p role="alert" className="text-xs text-rose-600">
                {linkError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              {existingLink && (
                <button
                  type="button"
                  onClick={() => applyLink(true)}
                  className="h-9 px-3 rounded-[10px] text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  Remove link
                </button>
              )}
              <button
                type="button"
                onClick={() => setLinkOpen(false)}
                className="h-9 px-3.5 rounded-[10px] border border-slate-200 bg-white text-sm font-semibold text-[#18152B] hover:bg-[#F3F2F7] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-[10px] bg-[#18152B] hover:bg-[#272245] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Apply link
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <div className="relative">
        {empty && placeholder && (
          <div className="absolute inset-0 px-3.5 py-2.5 text-sm leading-relaxed text-slate-600 pointer-events-none whitespace-pre-wrap">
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
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) e.preventDefault();
          }}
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
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
              e.preventDefault();
              openLink();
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
          className="relative px-3.5 py-2.5 text-sm leading-relaxed text-[#18152B] whitespace-pre-wrap break-words outline-hidden"
        />
      </div>
    </div>
  );
}
