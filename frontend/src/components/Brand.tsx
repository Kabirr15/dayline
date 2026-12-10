import type { ReactNode } from "react";

export function Brand({ wordmark }: { wordmark?: ReactNode }) {
  return (
    <div className={wordmark ? "brand brand--sign-in" : "brand"}>
      <span className="brand-horizon" aria-hidden="true" />
      {wordmark ?? (
        <>
          dayline<span className="brand-dot">.</span>
        </>
      )}
    </div>
  );
}
