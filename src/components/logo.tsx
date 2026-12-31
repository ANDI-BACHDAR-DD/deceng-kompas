/** A compass needle that is also a mountain: the lit face and the face in shadow. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2 4 27.5l12-5.2Z" fill="var(--orange)" />
      <path d="m16 2 12 25.5-12-5.2Z" fill="var(--ink)" opacity=".92" />
      <path d="M16 2v20.3" stroke="var(--canvas)" strokeWidth="1.4" />
    </svg>
  );
}
