import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The way back and the screen's name, on one line even at 320 px. */
export default function FlowHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onBack} className="shrink-0">
        <ArrowLeft aria-hidden="true" className="size-4" />
        <span className="max-2xs:sr-only">Back to Menu</span>
      </Button>
      <h1 className="type-title text-right">{title}</h1>
    </div>
  );
}
