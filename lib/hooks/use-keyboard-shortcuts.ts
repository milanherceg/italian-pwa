"use client";

import * as React from "react";

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Reusable keyboard shortcut hook that automatically ignores keypresses when
 * focus is inside `<input>`, `<textarea>`, `<select>`, or `[contenteditable]`
 * (except `Escape` and form `Enter` when `allowEnterInInput` is true).
 */
export function useKeyboardShortcuts(
  handler: (event: KeyboardEvent) => void,
  options: {
    enabled?: boolean;
    allowEnterInInput?: boolean;
  } = {}
) {
  const { enabled = true, allowEnterInInput = false } = options;
  const handlerRef = React.useRef(handler);

  React.useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  React.useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;

      const editable = isEditableTarget(event.target);
      if (editable) {
        const isEscape = event.key === "Escape";
        const isAllowedEnter =
          allowEnterInInput &&
          event.key === "Enter" &&
          !(event.target instanceof HTMLTextAreaElement);
        if (!isEscape && !isAllowedEnter) {
          return;
        }
      }

      handlerRef.current(event);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, allowEnterInInput]);
}
