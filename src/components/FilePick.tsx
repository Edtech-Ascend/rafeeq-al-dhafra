"use client";

import { useState } from "react";

/** File field with a button in the page's language (the browser's own one always speaks the browser's language). */
export function FilePick({ id, name, accept, label, hint }: { id: string; name: string; accept: string; label: string; hint: string }) {
  const [file, setFile] = useState("");
  return (
    <div>
      <label htmlFor={id} className="btn-quiet cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-palm/40">
        {label}
        <input id={id} name={name} type="file" accept={accept} className="sr-only" aria-describedby={`${id}-hint`}
          onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
      </label>
      {file && <p className="mt-1 text-sm font-semibold break-all" dir="auto" data-testid="file-name">{file}</p>}
      <p id={`${id}-hint`} className="mt-1 text-xs text-ink-2">{hint}</p>
    </div>
  );
}
