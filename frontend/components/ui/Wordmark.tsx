/** Three columns, the middle one is what is being worked on. */
export const Wordmark = ({ isShort = false }: { isShort?: boolean }) => (
  <span className="inline-flex items-center gap-2 text-lg font-bold leading-none">
    <svg viewBox="0 0 20 18" className="-mt-0.5 h-[18px] w-5 shrink-0" aria-hidden="true">
      <path className="fill-accent" d="M0 0h5v18H0zM15 0h5v8h-5z" />
      <path className="fill-today" d="M7.5 0h5v12h-5z" />
    </svg>
    <span className={isShort ? 'sr-only sm:not-sr-only' : undefined}>DevTask Manager</span>
  </span>
);
