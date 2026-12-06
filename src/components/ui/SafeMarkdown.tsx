import React from "react";

function renderInlineMarkdown(text: string): React.ReactNode[] {
  // Supports **bold**, *italic*, `code`, and [label](https://...)
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-on-surface">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-sm bg-surface-container border border-outline font-mono text-[12px] text-on-surface"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(part);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary-hover break-words rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function SafeMarkdown({
  content,
  muted = false,
}: {
  content: string;
  muted?: boolean;
}) {
  if (!content.trim()) {
    return (
      <p className="text-body-sm text-on-surface-muted italic">
        No extra instructions provided.
      </p>
    );
  }

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${keyPrefix}`}
        className={`list-disc pl-5 flex flex-col gap-1 text-body-md ${
          muted ? "text-on-surface-muted" : "text-on-surface"
        }`}
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(index);
      return;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(trimmed.slice(2).trim());
      return;
    }
    flushList(index);
    blocks.push(
      <p
        key={`p-${index}`}
        className={`text-body-md leading-relaxed ${
          muted ? "text-on-surface-muted" : "text-on-surface"
        }`}
      >
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="flex flex-col gap-2">{blocks}</div>;
}
