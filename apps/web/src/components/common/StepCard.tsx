import type { IconType } from "react-icons";
import IconTile from "@/components/common/IconTile";
import { Panel } from "@/components/ui/panel";

interface StepCardProps {
  step: number;
  title: string;
  Icon: IconType;
  text: string;
  /** One below the heading over the list. */
  as?: "h3" | "h4";
}

/** One numbered step of how a round goes. Put them in an <ol>. */
export default function StepCard({ step, title, Icon, text, as: Title = "h3" }: StepCardProps) {
  return (
    <Panel as="li" level="inset" className="flex items-start gap-4">
      <IconTile size="sm" fill="bg-sky-tint">
        {step}
      </IconTile>
      <div className="min-w-0 space-y-1">
        <Title className="type-heading flex items-center gap-2">
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {title}
        </Title>
        <p className="text-ink-muted">{text}</p>
      </div>
    </Panel>
  );
}
