import { AlertCircle, RotateCw } from "lucide-react";
export function ErrorState({
  error,
  retry,
}: {
  error: Error;
  retry?: () => void;
}) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={22} />
      <div>
        <strong>A small interruption</strong>
        <p>{error.message}</p>
        {retry && (
          <button className="secondary" onClick={retry}>
            <RotateCw size={15} />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
export function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading your workspace"
      className="skeletons"
    >
      <span className="sr-only">Loading your workspace…</span>
      {[1, 2, 3].map((i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
