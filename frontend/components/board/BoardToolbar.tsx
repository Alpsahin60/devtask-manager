'use client';

import type { TaskPriority } from '@/types';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import {
  DUE_FILTERS,
  EMPTY_VIEW,
  isFiltered,
  PRIORITIES,
  PRIORITY_LABEL,
  SORTS,
  type BoardView,
  type DueFilter,
  type Sort,
} from '@/lib/tasks';

interface ChoiceProps {
  label: string;
  value: string;
  options: Record<string, string>;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  onChange: (value: string) => void;
}

const Choice = ({ label, value, options, placeholder, onChange }: ChoiceProps) => (
  <select
    aria-label={label}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    className={`h-10 min-w-0 rounded border bg-surface pl-2 pr-1 ${
      placeholder && value ? 'border-accent font-semibold text-accent' : 'border-edge'
    }`}
  >
    {placeholder && <option value="">{placeholder}</option>}
    {Object.entries(options).map(([key, text]) => (
      <option key={key} value={key}>
        {text}
      </option>
    ))}
  </select>
);

interface BoardToolbarProps {
  view: BoardView;
  onChange: (view: BoardView) => void;
  onCreate: () => void;
}

export const BoardToolbar = ({ view, onChange, onCreate }: BoardToolbarProps) => (
  <div className="flex flex-wrap items-center gap-2">
    <div className="relative min-w-0 flex-1 basis-32 sm:max-w-xs">
      <Icon name="search" className="pointer-events-none absolute left-3 top-3 text-muted" />
      <input
        type="search"
        aria-label="Aufgaben durchsuchen"
        placeholder="Suchen"
        value={view.query}
        onChange={(event) => onChange({ ...view, query: event.target.value })}
        className="h-10 w-full rounded border border-edge bg-surface pl-9 pr-3 placeholder:text-muted"
      />
    </div>
    <Button variant="primary" onClick={onCreate} className="sm:order-last sm:ml-auto">
      <Icon name="plus" />
      Neue Aufgabe
    </Button>
    <div className="grid w-full grid-cols-[1fr_1fr_1.3fr] gap-2 sm:flex sm:w-auto">
      <Choice
        label="Nach Priorität filtern"
        placeholder="Priorität"
        value={view.priority ?? ''}
        options={Object.fromEntries(PRIORITIES.map((priority) => [priority, PRIORITY_LABEL[priority]]))}
        onChange={(value) => onChange({ ...view, priority: (value || null) as TaskPriority | null })}
      />
      <Choice
        label="Nach Termin filtern"
        placeholder="Termin"
        value={view.due ?? ''}
        options={DUE_FILTERS}
        onChange={(value) => onChange({ ...view, due: (value || null) as DueFilter | null })}
      />
      <Choice
        label="Sortierung"
        value={view.sort}
        options={SORTS}
        onChange={(value) => onChange({ ...view, sort: value as Sort })}
      />
      {isFiltered(view) && (
        <Button
          variant="quiet"
          className="col-span-3"
          onClick={() => onChange({ ...EMPTY_VIEW, sort: view.sort })}
        >
          Filter zurücksetzen
        </Button>
      )}
    </div>
  </div>
);
