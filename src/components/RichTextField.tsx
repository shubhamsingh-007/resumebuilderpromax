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
} from "@/lib/rich-text";
import { cleanUrlDisplay, normalizeLinkAddress } from "@/lib/contact-links";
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
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [existingLink, setExistingLink] = useState(false);
  const linkRange = useRef<Range | null>(null);
  const existingAnchor = useRef<HTMLAnchorElement | null>(null);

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
    if (typeof document.queryCommandState !== "function") return;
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
    if (!el) return;
    const sel = document.getSelection();
    let range: Range;
    let anchor: HTMLAnchorElement | null = null;

    if (sel && sel.anchorNode && el.contains(sel.anchorNode) && sel.rangeCount > 0) {
      const foundAnchor = (
        sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode.parentElement
      )?.closest("a");
      anchor = foundAnchor && el.contains(foundAnchor) ? foundAnchor : null;
      range = sel.getRangeAt(0).cloneRange();
      if (anchor) range.selectNodeContents(anchor);
    } else {
      // Allow inserting a link even when no caret is currently inside the editor.
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }

    linkRange.current = range;
    existingAnchor.current = anchor;
    const initialText = anchor ? (anchor.textContent ?? "") : range.toString();
    setLinkText(initialText);
    setLinkUrl(anchor?.getAttribute("href") ?? "");
    setExistingLink(!!anchor);
    setLinkError("");
    setLinkOpen(true);
  };

  const applyLink = (remove = false) => {
    const el = editorRef.current;
    const range = linkRange.current;
    if (!el) return;

    if (remove) {
      const anchor = existingAnchor.current;
      if (anchor && el.contains(anchor)) {
        const textNode = document.createTextNode(anchor.textContent ?? "");
        anchor.replaceWith(textNode);
      } else if (range && el.contains(range.startContainer) && el.contains(range.endContainer)) {
        el.focus();
        const sel = document.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand("unlink");
      }
      emit();
      setLinkOpen(false);
      refreshActive();
      return;
    }

    const href = normalizeLinkAddress(linkUrl);
    if (!href) {
      setLinkError(
        "Enter a valid website address (e.g. linkedin.com/in/name or https://...), mailto:, or tel: link.",
      );
      return;
    }

    const displayLabel = linkText.trim() || cleanUrlDisplay(href, true) || href;

    const anchor = existingAnchor.current;
    if (anchor && el.contains(anchor)) {
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.style.textDecoration = "underline";
      anchor.textContent = displayLabel;
    } else {
      const newAnchor = document.createElement("a");
      newAnchor.href = href;
      newAnchor.target = "_blank";
      newAnchor.rel = "noopener noreferrer";
      newAnchor.style.textDecoration = "underline";
      newAnchor.textContent = displayLabel;

      if (range && el.contains(range.startContainer) && el.contains(range.endContainer)) {
        range.deleteContents();
        range.insertNode(newAnchor);
        const after = document.createRange();
        after.setStartAfter(newAnchor);
        after.collapse(true);
        const sel = document.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(after);
      } else {
        el.appendChild(newAnchor);
      }
    }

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
          <DialogDescription>
            Choose the short display text shown on your resume and the link address it opens.
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
            className="space-y-4"
          >
            <label className="block text-sm font-medium">
              Display text (short form)
              <Input
                aria-label="Display text"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
                placeholder="e.g. LinkedIn, Live Demo, GitHub"
                className="mt-1"
                autoFocus={!linkText}
              />
            </label>
            <label className="block text-sm font-medium">
              Link address
              <Input
                aria-label="Link address"
                value={linkUrl}
                onChange={(e) => {
                  setLinkUrl(e.target.value);
                  if (linkError) setLinkError("");
                }}
                placeholder="https://linkedin.com/in/your-name"
                className="mt-1"
                autoFocus={Boolean(linkText)}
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
