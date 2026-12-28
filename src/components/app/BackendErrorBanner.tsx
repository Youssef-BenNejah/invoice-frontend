import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type BackendErrorBannerProps = {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
};

/**
 * A failed request can simply be the backend restarting (it self-heals within seconds — see the
 * desktop app's supervisor) — react-query doesn't keep polling a page the user is just sitting
 * on, so without this the error stays on screen until the user navigates away and back. The retry
 * button re-runs the query in place instead of requiring a full app relaunch.
 */
export function BackendErrorBanner({ message, onRetry, retrying }: BackendErrorBannerProps) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
      <span>{message} Vérifiez que le serveur backend est démarré.</span>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0 rounded-lg border-destructive/30 text-destructive hover:bg-destructive/10"
        onClick={() => onRetry()}
        disabled={retrying}
      >
        <RefreshCw className={`mr-1.5 size-3.5 ${retrying ? "animate-spin" : ""}`} />
        Réessayer
      </Button>
    </div>
  );
}
