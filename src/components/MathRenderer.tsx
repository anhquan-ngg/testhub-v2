"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { BlockMath, InlineMath } from "react-katex";
import "katex/dist/katex.min.css";

interface MathRendererProps {
  content: string;
  className?: string;
}

export function MathRenderer({ content, className = "" }: MathRendererProps) {
  const t = useTranslations("shared.mathInput");
  if (!content) return null;

  try {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let key = 0;

    // A numeric inline opener can also be a price. Don't pair it with
    // the opener of a later formula or price (e.g. "$5 to $10").
    const mathPattern =
      /(?<![\\$])\$\$(.+?)\$\$|(?<![\\$])\$(?=\d)((?:\\\$|[^$\r\n])+?)(?<=\S)\$(?![\p{L}\d$\\({])|(?<![\\$])\$(?![\d$])((?:\\\$|[^$\r\n])+?)\$(?![\d$])/gu;
    const allMatches = Array.from(content.matchAll(mathPattern), (match) => ({
      index: match.index,
      length: match[0].length,
      math: match[1] ?? match[2] ?? match[3],
      type: match[1] !== undefined ? "display" : "inline",
    }));

    // Render parts
    allMatches.forEach((match) => {
      // Add text before this match
      if (match.index > lastIndex) {
        const textBefore = content.substring(lastIndex, match.index);
        parts.push(<span key={key++}>{textBefore}</span>);
      }

      // Add the math component
      try {
        if (match.type === "display") {
          parts.push(<BlockMath key={key++} math={match.math} />);
        } else {
          parts.push(<InlineMath key={key++} math={match.math} />);
        }
      } catch {
        // If rendering fails, show the original text
        const originalText = content.substring(
          match.index,
          match.index + match.length
        );
        parts.push(
          <span
            key={key++}
            className="text-danger-foreground"
            title={t("renderError")}
          >
            {originalText}
          </span>
        );
      }

      lastIndex = match.index + match.length;
    });

    // Add remaining text
    if (lastIndex < content.length) {
      parts.push(<span key={key++}>{content.substring(lastIndex)}</span>);
    }

    return (
      <div className={`${className} leading-relaxed`}>
        {parts.length > 0 ? parts : content}
      </div>
    );
  } catch {
    // Fallback to plain text if there's an error
    return <div className={className}>{content}</div>;
  }
}
