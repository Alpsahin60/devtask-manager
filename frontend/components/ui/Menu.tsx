'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IconButton } from './Button';
import { Icon } from './Icon';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  isDanger?: boolean;
}

interface MenuProps {
  label: string;
  /** Groups of entries, separated by a line. */
  groups: MenuItem[][];
  buttonId?: string;
}

export const Menu = ({ label, groups, buttonId }: MenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!isOpen) return;
    listRef.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
    listRef.current?.scrollIntoView({ block: 'nearest' });
    const closeOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const handleKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    items.at(target % items.length)?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        ref={buttonRef}
        id={buttonId}
        label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          setIsOpen(true);
        }}
      >
        <Icon name="more" />
      </IconButton>
      {isOpen && (
        <div
          ref={listRef}
          id={listId}
          role="menu"
          aria-label={label}
          onKeyDown={handleKey}
          className="absolute right-0 top-full z-20 mt-1 w-max min-w-48 max-w-[80vw] scroll-my-4 rounded border border-line bg-surface py-1 shadow-overlay"
        >
          {groups.map((items, index) => (
            <div
              key={index}
              role="group"
              className={index > 0 ? 'mt-1 border-t border-line pt-1' : undefined}
            >
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className={`block w-full px-4 py-2 text-left hover:bg-sunken focus:bg-sunken ${
                    item.isDanger ? 'text-danger' : ''
                  }`}
                  onClick={() => {
                    close();
                    item.onSelect();
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
