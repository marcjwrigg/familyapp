"use client";

import { useMemo } from "react";

// Match URLs starting with http(s):// or www.
const URL_REGEX =
  /(?:https?:\/\/|www\.)[^\s<>"'()]+(?:\([^\s<>"']*\))*[^\s<>"'.,;:!?)}\]]/gi;

interface LinkifiedTextProps {
  text: string;
  isOwn: boolean;
}

interface TextPart {
  type: "text" | "link";
  value: string;
  href?: string;
}

function parseText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const matchStart = match.index;
    const matchText = match[0];

    if (matchStart > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, matchStart) });
    }

    const href = matchText.startsWith("http") ? matchText : `https://${matchText}`;
    parts.push({ type: "link", value: matchText, href });

    lastIndex = matchStart + matchText.length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }

  return parts;
}

export function LinkifiedText({ text, isOwn }: LinkifiedTextProps) {
  const parts = useMemo(() => parseText(text), [text]);

  if (parts.length === 1 && parts[0].type === "text") {
    return <>{text}</>;
  }

  return (
    <>
      {parts.map((part, i) =>
        part.type === "link" ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`underline break-all ${
              isOwn
                ? "text-primary-foreground/90 hover:text-primary-foreground"
                : "text-primary hover:text-primary/80"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {part.value}
          </a>
        ) : (
          <span key={i}>{part.value}</span>
        ),
      )}
    </>
  );
}
