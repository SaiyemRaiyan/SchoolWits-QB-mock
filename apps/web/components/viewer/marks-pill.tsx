/** The board's yellow "4 marks" pill beside a question number. */
export function MarksPill({ marks }: { marks: number | null }) {
  if (marks == null) return null;
  return (
    <span className="shrink-0 rounded-full bg-marker px-3 py-1 text-sm font-semibold text-ink">
      {marks} mark{marks === 1 ? "" : "s"}
    </span>
  );
}
