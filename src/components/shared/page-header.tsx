import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  action?: React.ReactNode;
  backHref?: string;
  className?: string;
}

export function PageHeader({
  title,
  action,
  backHref,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border pt-[env(safe-area-inset-top)]",
        className
      )}
    >
      <div className="flex items-center h-14 px-4 gap-3">
        {backHref && (
          <Link
            href={backHref}
            className="flex items-center justify-center -ml-2 h-9 w-9 rounded-full hover:bg-accent transition-colors text-foreground"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}

        <h1 className="text-lg font-semibold flex-1 truncate">{title}</h1>

        {action && <div className="flex-shrink-0">{action}</div>}
      </div>
    </header>
  );
}
