"use client";

import { Icon } from "./Icon";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary mt-4 w-full">
      <Icon name="print" size={18} /> {label}
    </button>
  );
}
