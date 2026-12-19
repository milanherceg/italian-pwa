"use client";

import * as React from "react";

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export interface UseDrillShortcutsOptions {
  enabled?: boolean;
  /** Called for keys '1'..'4' with 0-based index (0..3). */
  onSelectOption?: (index: number) => void;
  /** Called on 'Enter'. */
  onPrimaryAction?: () => void;
  /** Called on 'Space' (prevents default page scroll). */
  onPlayAudio?: () => void;
  /** Called on 'V' (open/close grammar guide). */
  onToggleGuide?: () => void;
  /** Called on 'Escape' (close active modal/sheet/drawer). */
  onEscape?: () => void;
  /** Allow Enter inside single-line <input> to trigger onPrimaryAction (default: true). */
  allowEnterInInput?: boolean;
  /** When true, only Escape (and V if guide is open) is handled. */
  modalOpen?: boolean;
}

/**
 * Desktop keyboard shortcuts hook for interactive drill screens.
 * Safely ignores typing inside `<input>`, `<textarea>`, `<select>`, or `[contenteditable]`
 * (except `Enter` for submit/continue and `Escape`).
 */
export function useDrillShortcuts(options: UseDrillShortcutsOptions): void {
  const {
    enabled = true,
    allowEnterInInput = true,
    modalOpen = false,
  } = options;

  const optionsRef = React.useRef(options);
  React.useEffect(() => {
    optionsRef.current = options;
  });

  React.useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const current = optionsRef.current;

      if (event.key === "Escape") {
        if (current.onEscape) {
          event.preventDefault();
          current.onEscape();
        }
        return;
      }

      const editable = isEditableElement(event.target);
      if (editable) {
        const isAllowedEnter =
          allowEnterInInput &&
          event.key === "Enter" &&
          !(event.target instanceof HTMLTextAreaElement);
        if (!isAllowedEnter) {
          return;
        }
        if (current.onPrimaryAction) {
          event.preventDefault();
          current.onPrimaryAction();
        }
        return;
      }

      // If a modal/sheet is open, only allow Escape (above) or 'V' to toggle guide closed
      const hasDomModal = Boolean(
        document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')
      );
      if (modalOpen || hasDomModal) {
        if (event.key.toLowerCase() === "v" && current.onToggleGuide) {
          event.preventDefault();
          current.onToggleGuide();
        }
        return;
      }

      if (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4") {
        const idx = Number(event.key) - 1;
        if (current.onSelectOption) {
          event.preventDefault();
          current.onSelectOption(idx);
        }
        return;
      }

      if (event.key === "Enter") {
        if (current.onPrimaryAction) {
          event.preventDefault();
          current.onPrimaryAction();
        }
        return;
      }

      if (event.key === " ") {
        if (current.onPlayAudio) {
          event.preventDefault();
          current.onPlayAudio();
        }
        return;
      }

      if (event.key.toLowerCase() === "v") {
        if (current.onToggleGuide) {
          event.preventDefault();
          current.onToggleGuide();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, allowEnterInInput, modalOpen]);
}
