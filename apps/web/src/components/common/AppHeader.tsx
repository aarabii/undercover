import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { GiSecretBook } from "react-icons/gi";
import BrandLogo from "@/components/common/BrandLogo";
import RulesDialog from "@/components/modals/RulesDialog";
import { Button } from "@/components/ui/button";

interface AppHeaderProps {
  variant?: "landing" | "play";
}

export default function AppHeader({ variant = "landing" }: AppHeaderProps) {
  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <header className="flex w-full items-center justify-between gap-2 select-none">
      <a href="/" className="min-w-0 shrink text-ink no-underline" title="Undercover — Return to Home">
        <BrandLogo shrinks />
      </a>

      <nav className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRulesOpen(true)} title="How to play Undercover">
          <GiSecretBook aria-hidden="true" className="size-4 shrink-0" />
          <span className="hidden sm:inline">Game Rules</span>
          <span className="sm:hidden">Rules</span>
        </Button>

        {variant === "play" && (
          <Button asChild variant="outline" size="sm" className="max-xs:w-10 max-xs:px-0">
            <a href="/" title="Return to Home">
              <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              <span className="max-xs:sr-only">Home</span>
            </a>
          </Button>
        )}
      </nav>

      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
    </header>
  );
}
