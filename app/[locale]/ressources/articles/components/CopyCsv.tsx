"use client";

import { useState } from "react";

type Props = { href: string; copy: string; copied: string; error: string };

export default function CopyCsv({ href, copy, copied, error }: Props) {
  const [message, setMessage] = useState("");
  async function copyDataset() {
    try {
      await navigator.clipboard.writeText(decodeURIComponent(href.slice(href.indexOf(",") + 1)));
      setMessage(copied);
    } catch {
      setMessage(error);
    }
  }
  return (
    <>
      <button type="button" className="py-2 underline underline-offset-4" onClick={copyDataset}>{copy}</button>
      <span role="status">{message}</span>
    </>
  );
}
