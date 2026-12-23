import { useEffect, useState } from "react";

/** Keep it mounted and change the message: a region that appears with its text is often not read out. */
export function LiveMessage({ message }: { message: string }) {
  const [text, setText] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setText(message), 100);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {text}
    </p>
  );
}
