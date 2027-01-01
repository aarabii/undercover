import { useState } from "react";
import { Heart, Newspaper } from "lucide-react";
import BrandLogo from "@/components/common/BrandLogo";
import Container from "@/components/common/Container";
import PatchNotesDrawer from "@/components/modals/PatchNotesDrawer";
import { Button } from "@/components/ui/button";
import { CURRENT_VERSION } from "@/lib/patchNotes";

const AUTHOR_URL = import.meta.env.PUBLIC_AUTHOR_URL?.trim() || "https://github.com/aarabii";

// Privacy and terms are optional, for people who host their own copy
const LINKS = [
  { label: "Report Bug", href: "https://github.com/aarabii/undercover/issues/new?template=bug_report.yml" },
  { label: "Privacy", href: import.meta.env.PUBLIC_PRIVACY_URL?.trim() },
  { label: "Terms", href: import.meta.env.PUBLIC_TERMS_URL?.trim() },
].filter((link) => link.href);

export default function AppFooter() {
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);

  return (
    <footer className="glass-bar mt-12 border-t-thick border-ink py-6 select-none">
      <Container
        id="app-footer-container"
        className="flex flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left"
      >
        <BrandLogo />

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="compact"
            onClick={() => setPatchNotesOpen(true)}
            title="View latest updates and patch notes"
          >
            <Newspaper aria-hidden="true" className="size-4" />
            Updates
            <span className="type-code">{CURRENT_VERSION}</span>
          </Button>
          {LINKS.map(({ label, href }) => (
            <Button key={label} asChild variant="outline" size="compact">
              <a href={href} target="_blank" rel="noopener noreferrer">
                {label}
              </a>
            </Button>
          ))}
        </div>

        <p className="type-label flex items-center gap-1 text-ink-muted">
          Made with <Heart aria-hidden="true" className="size-4 fill-amber-base text-ink" /> by
          <a
            href={AUTHOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-6 items-center text-ink no-underline hover:underline"
          >
            aarabii
          </a>
        </p>
      </Container>

      <PatchNotesDrawer open={patchNotesOpen} onOpenChange={setPatchNotesOpen} />
    </footer>
  );
}
