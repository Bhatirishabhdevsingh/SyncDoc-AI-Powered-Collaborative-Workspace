"use client";

import { useMemo, useRef, useState } from "react";
import type { PresenceUser } from "@/lib/types";

type ViewMode = "write" | "split" | "preview";

type FormatResult = {
  nextValue: string;
  selectionStart: number;
  selectionEnd: number;
};

function countWords(value: string) {
  const normalized = value.trim();
  return normalized ? normalized.split(/\s+/).length : 0;
}

function getParagraphNumber(value: string, position: number) {
  return value.slice(0, Math.max(0, position)).split(/\n{2,}|\n/).length;
}

function applyInlineFormat(
  value: string,
  start: number,
  end: number,
  prefix: string,
  suffix: string,
  placeholder: string
): FormatResult {
  const hasSelection = start !== end;
  const selectedText = value.slice(start, end);
  const innerText = hasSelection ? selectedText : placeholder;
  const wrapped = `${prefix}${innerText}${suffix}`;
  const nextValue = value.slice(0, start) + wrapped + value.slice(end);
  const selectionStart = start + prefix.length;
  const selectionEnd = selectionStart + innerText.length;

  return {
    nextValue,
    selectionStart,
    selectionEnd
  };
}

function applyLinePrefix(
  value: string,
  start: number,
  end: number,
  prefix: string
): FormatResult {
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const nextNewline = value.indexOf("\n", end);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split("\n");
  const shouldRemove = lines.every(
    (line) => !line.trim() || line.startsWith(prefix)
  );

  const formattedLines = lines.map((line) => {
    if (!line.trim()) {
      return line;
    }

    return shouldRemove ? line.slice(prefix.length) : `${prefix}${line}`;
  });

  const replacement = formattedLines.join("\n");
  const nextValue = value.slice(0, lineStart) + replacement + value.slice(lineEnd);

  return {
    nextValue,
    selectionStart: lineStart,
    selectionEnd: lineStart + replacement.length
  };
}

function renderInlineContent(text: string, keyPrefix: string) {
  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let tokenIndex = 0;

  const patterns = [
    {
      regex: /\*\*(.+?)\*\*/,
      render: (value: string) => <strong className="font-semibold text-slate-950">{value}</strong>
    },
    {
      regex: /_(.+?)_/,
      render: (value: string) => <em className="italic">{value}</em>
    },
    {
      regex: /`(.+?)`/,
      render: (value: string) => (
        <code className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[0.9em] text-slate-800">
          {value}
        </code>
      )
    }
  ];

  while (remaining.length > 0) {
    let earliestMatch:
      | {
          index: number;
          length: number;
          value: string;
          render: (value: string) => React.ReactNode;
        }
      | undefined;

    for (const pattern of patterns) {
      const match = pattern.regex.exec(remaining);
      if (!match || match.index === undefined) {
        continue;
      }

      if (!earliestMatch || match.index < earliestMatch.index) {
        earliestMatch = {
          index: match.index,
          length: match[0].length,
          value: match[1],
          render: pattern.render
        };
      }
    }

    if (!earliestMatch) {
      nodes.push(remaining);
      break;
    }

    if (earliestMatch.index > 0) {
      nodes.push(remaining.slice(0, earliestMatch.index));
    }

    nodes.push(
      <span key={`${keyPrefix}-${tokenIndex}`}>
        {earliestMatch.render(earliestMatch.value)}
      </span>
    );

    remaining = remaining.slice(earliestMatch.index + earliestMatch.length);
    tokenIndex += 1;
  }

  return nodes;
}

function renderPreview(value: string) {
  const lines = value.split("\n");
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^###\s+/.test(line)) {
      blocks.push(
        <h3 key={`h3-${index}`} className="font-display text-xl font-semibold text-slate-950">
          {renderInlineContent(line.replace(/^###\s+/, ""), `h3-${index}`)}
        </h3>
      );
      index += 1;
      continue;
    }

    if (/^##\s+/.test(line)) {
      blocks.push(
        <h2 key={`h2-${index}`} className="font-display text-2xl font-semibold text-slate-950">
          {renderInlineContent(line.replace(/^##\s+/, ""), `h2-${index}`)}
        </h2>
      );
      index += 1;
      continue;
    }

    if (/^#\s+/.test(line)) {
      blocks.push(
        <h1 key={`h1-${index}`} className="font-display text-3xl font-semibold text-slate-950">
          {renderInlineContent(line.replace(/^#\s+/, ""), `h1-${index}`)}
        </h1>
      );
      index += 1;
      continue;
    }

    if (/^>\s+/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s+/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^>\s+/, ""));
        index += 1;
      }

      blocks.push(
        <blockquote
          key={`quote-${index}`}
          className="rounded-[1.4rem] border-l-4 border-accent bg-indigo-50 px-5 py-4 text-slate-700"
        >
          {renderInlineContent(quoteLines.join(" "), `quote-${index}`)}
        </blockquote>
      );
      continue;
    }

    if (/^- \[[ xX]\]\s+/.test(line) || /^-\s+/.test(line)) {
      const items: string[] = [];
      const checklistState: Array<boolean | null> = [];

      while (
        index < lines.length &&
        (/^- \[[ xX]\]\s+/.test(lines[index]) || /^-\s+/.test(lines[index]))
      ) {
        const item = lines[index];
        const isChecklist = /^- \[[ xX]\]\s+/.test(item);
        checklistState.push(
          isChecklist ? item.startsWith("- [x]") || item.startsWith("- [X]") : null
        );
        items.push(item.replace(/^- \[[ xX]\]\s+/, "").replace(/^-\s+/, ""));
        index += 1;
      }

      blocks.push(
        <ul key={`ul-${index}`} className="space-y-2 rounded-[1.4rem] bg-white/70 px-5 py-4">
          {items.map((item, itemIndex) => (
            <li key={`ul-${index}-${itemIndex}`} className="flex items-start gap-3 text-slate-700">
              {checklistState[itemIndex] === null ? (
                <span className="mt-2 h-2.5 w-2.5 rounded-full bg-accent" />
              ) : (
                <span
                  className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md border text-xs ${
                    checklistState[itemIndex]
                      ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-500"
                  }`}
                >
                  {checklistState[itemIndex] ? "✓" : ""}
                </span>
              )}
              <span>{renderInlineContent(item, `ul-${index}-${itemIndex}`)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];

      while (index < lines.length && /^\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s+/, ""));
        index += 1;
      }

      blocks.push(
        <ol key={`ol-${index}`} className="space-y-2 pl-6 text-slate-700">
          {items.map((item, itemIndex) => (
            <li key={`ol-${index}-${itemIndex}`} className="pl-1">
              {renderInlineContent(item, `ol-${index}-${itemIndex}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length && lines[index].trim()) {
      paragraphLines.push(lines[index]);
      index += 1;
    }

    blocks.push(
      <p key={`p-${index}`} className="text-[15px] leading-8 text-slate-700">
        {renderInlineContent(paragraphLines.join(" "), `p-${index}`)}
      </p>
    );
  }

  if (blocks.length === 0) {
    return (
      <div className="rounded-[1.6rem] border border-dashed border-line bg-white/60 px-5 py-8 text-sm text-muted">
        Nothing written yet. Start drafting in the editor to see the formatted preview here.
      </div>
    );
  }

  return <div className="space-y-4">{blocks}</div>;
}

export function Editor({
  title,
  value,
  onChange,
  onCursorChange,
  readOnly,
  saveState,
  activeUsers,
  remoteCursors
}: {
  title: string;
  value: string;
  onChange: (nextValue: string) => void;
  onCursorChange: (position: number) => void;
  readOnly: boolean;
  saveState: "idle" | "saving" | "saved";
  activeUsers: PresenceUser[];
  remoteCursors: Array<{ userName: string; position: number }>;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("split");

  const wordCount = useMemo(() => countWords(value), [value]);
  const paragraphCount = useMemo(
    () => value.split(/\n{2,}|\n/).filter((line) => line.trim()).length,
    [value]
  );
  const collaboratorHints = useMemo(
    () =>
      remoteCursors.map((cursor) => ({
        ...cursor,
        paragraph: getParagraphNumber(value, cursor.position)
      })),
    [remoteCursors, value]
  );

  function applyFormatting(
    formatter: (value: string, start: number, end: number) => FormatResult
  ) {
    const textarea = textareaRef.current;
    if (!textarea || readOnly) {
      return;
    }

    const result = formatter(
      value,
      textarea.selectionStart ?? 0,
      textarea.selectionEnd ?? 0
    );

    onChange(result.nextValue);
    onCursorChange(result.selectionEnd);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  }

  return (
    <section className="panel flex min-h-[72vh] flex-col overflow-hidden">
      <div className="border-b border-line px-6 py-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">Workspace</p>
            <h1 className="mt-2 font-display text-2xl font-semibold md:text-3xl">{title}</h1>
            <p className="mt-2 text-sm text-muted">
              {readOnly
                ? "Viewer mode: document and chat are read only."
                : "Rich writing mode: formatting, preview, and live sync stay in one surface."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeUsers.map((user) => (
              <div
                key={user.id}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-accentSoft text-xs font-semibold text-accent"
                title={user.name}
              >
                {user.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            ))}
            <span className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
              {saveState === "saving" ? "Saving..." : saveState === "saved" ? "Saved" : "Live"}
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="metric-card p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Words</p>
            <p className="mt-2 text-lg font-semibold text-ink">{wordCount}</p>
          </div>
          <div className="metric-card p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Paragraphs</p>
            <p className="mt-2 text-lg font-semibold text-ink">{paragraphCount}</p>
          </div>
          <div className="metric-card p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Access</p>
            <p className="mt-2 text-lg font-semibold text-ink">
              {readOnly ? "Viewer" : "Editor"}
            </p>
          </div>
        </div>

        {collaboratorHints.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {collaboratorHints.map((cursor) => (
              <span
                key={`${cursor.userName}-${cursor.position}`}
                className="badge bg-indigo-50 text-indigo-700"
              >
                {cursor.userName} editing paragraph {cursor.paragraph}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-4 py-3">
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() =>
              applyFormatting((current, start, end) =>
                applyInlineFormat(current, start, end, "**", "**", "bold text")
              )
            }
            type="button"
          >
            Bold
          </button>
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() =>
              applyFormatting((current, start, end) =>
                applyInlineFormat(current, start, end, "_", "_", "italic text")
              )
            }
            type="button"
          >
            Italic
          </button>
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() => applyFormatting((current, start, end) => applyLinePrefix(current, start, end, "## "))}
            type="button"
          >
            Heading
          </button>
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() => applyFormatting((current, start, end) => applyLinePrefix(current, start, end, "- "))}
            type="button"
          >
            Bullet List
          </button>
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() => applyFormatting((current, start, end) => applyLinePrefix(current, start, end, "- [ ] "))}
            type="button"
          >
            Checklist
          </button>
          <button
            className="button-secondary px-3 py-2 text-xs"
            onClick={() => applyFormatting((current, start, end) => applyLinePrefix(current, start, end, "> "))}
            type="button"
          >
            Quote
          </button>

          <div className="ml-auto flex items-center gap-2 rounded-full bg-slate-100 p-1">
            {(["write", "split", "preview"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                  viewMode === mode
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
                onClick={() => setViewMode(mode)}
                type="button"
              >
                {mode === "write" ? "Write" : mode === "split" ? "Split" : "Preview"}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex-1 p-4 md:p-6">
        <div
          className={`grid h-full gap-4 ${
            viewMode === "split" ? "xl:grid-cols-[minmax(0,1.2fr),minmax(18rem,0.8fr)]" : ""
          }`}
        >
          {viewMode !== "preview" ? (
            <div className="flex min-h-[56vh] flex-col rounded-[2rem] border border-line bg-slate-50">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Collaborative editor</p>
                  <p className="text-xs text-muted">
                    {readOnly
                      ? "Read-only surface for viewers."
                      : "Formatting toolbar keeps the underlying text collaborative and conflict-safe."}
                  </p>
                </div>
                <span className="badge bg-white text-slate-700">
                  {readOnly ? "Read only" : "Live sync"}
                </span>
              </div>

              <textarea
                ref={textareaRef}
                className="h-full min-h-[52vh] w-full flex-1 rounded-b-[2rem] bg-transparent p-5 font-mono text-sm leading-7 text-ink outline-none"
                readOnly={readOnly}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onSelect={(event) => onCursorChange(event.currentTarget.selectionStart ?? 0)}
                onKeyUp={(event) => onCursorChange(event.currentTarget.selectionStart ?? 0)}
                placeholder={
                  readOnly
                    ? "This document is read only for your role."
                    : "Start writing. Use the toolbar for headings, lists, quotes, and inline emphasis."
                }
              />
            </div>
          ) : null}

          {viewMode !== "write" ? (
            <div className="flex min-h-[56vh] flex-col rounded-[2rem] border border-line bg-white/75 backdrop-blur">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Formatted preview</p>
                  <p className="text-xs text-muted">
                    Headings, lists, quotes, checklists, bold, italic, and inline code render here.
                  </p>
                </div>
                <span className="badge bg-sky-50 text-sky-700">Preview</span>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-5">{renderPreview(value)}</div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
