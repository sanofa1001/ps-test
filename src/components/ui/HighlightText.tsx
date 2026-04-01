import { memo } from "react";

import { highlightParts } from "../../hooks/useSearch";

function HighlightText({
  text,
  query,
  className = "",
  matchClassName = "rounded bg-amber-500/25 text-amber-200",
}: {
  text: string;
  query: string;
  className?: string;
  matchClassName?: string;
}) {
  const parts = highlightParts(text, query);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.match ? (
          <mark key={i} className={matchClassName}>
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </span>
  );
}

export default memo(HighlightText);
