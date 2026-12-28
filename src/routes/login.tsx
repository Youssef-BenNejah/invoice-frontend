import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Delete } from "lucide-react";
import { AuthLayout } from "@/components/app/AuthLayout";
import { Checkbox } from "@/components/ui/checkbox";
import { ApiError, loginWithPin } from "@/lib/api";
import { redirectIfAuthenticated } from "@/lib/route-guards";

export const Route = createFileRoute("/login")({
  beforeLoad: redirectIfAuthenticated,
  head: () => ({
    meta: [
      { title: "Connexion" },
      { name: "description", content: "Connectez-vous à votre espace de facturation Facture." },
      { property: "og:title", content: "Connexion" },
      { property: "og:description", content: "Accédez à vos factures, clients et rapports." },
    ],
  }),
  component: Login,
});

const PIN_LENGTH = 4;
const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "backspace"] as const;

function Login() {
  const navigate = useNavigate();
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  // A plain ref, not state: must block a second submit synchronously, in the same tick as the
  // digit that completes the PIN, before React has had any chance to re-render and reflect
  // `loading` back into the disabled buttons — `loading` alone isn't enough to stop a rapid
  // double-tap (or a stray duplicate event) from firing two login attempts for one PIN entry,
  // which would waste one of the account's limited failed-attempt retries for nothing.
  const submittingRef = useRef(false);

  // Keep a real (if invisible) input focused so a physical/numeric keyboard works exactly like
  // the on-screen keypad — both just funnel into the same `pin` state.
  useEffect(() => {
    hiddenInputRef.current?.focus();
  }, []);

  const attemptLogin = async (candidate: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    try {
      const user = await loginWithPin(candidate, remember);
      toast.success("Connexion réussie", { description: `Bienvenue ${user.firstName ?? user.email}` });
      navigate({ to: user.role === "ADMIN" ? "/services" : "/personnes" });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Impossible de se connecter au serveur";
      toast.error("Connexion impossible", { description: message });
      setPin("");
      hiddenInputRef.current?.focus();
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const appendDigit = (digit: string) => {
    if (loading || submittingRef.current) return;
    setPin((prev) => {
      if (prev.length >= PIN_LENGTH) return prev;
      const next = prev + digit;
      if (next.length === PIN_LENGTH) {
        void attemptLogin(next);
      }
      return next;
    });
  };

  const backspace = () => {
    if (loading || submittingRef.current) return;
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <AuthLayout
      title="Bon retour parmi nous"
      subtitle="Entrez votre code PIN pour accéder à votre espace."
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link to="/rejoindre" className="font-semibold text-ocean underline-offset-4 hover:underline">
            Demander l'accès
          </Link>
        </>
      }
    >
      <div className="space-y-6">
        {/* Invisible input so a physical keyboard (desktop) types into the same state as the keypad. */}
        <input
          ref={hiddenInputRef}
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={PIN_LENGTH}
          value={pin}
          disabled={loading}
          onChange={(e) => {
            if (submittingRef.current) return;
            const digits = e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH);
            setPin(digits);
            if (digits.length === PIN_LENGTH) {
              void attemptLogin(digits);
            }
          }}
          className="sr-only"
          aria-label="Code PIN"
        />

        <div className="flex justify-center gap-4">
          {Array.from({ length: PIN_LENGTH }).map((_, i) => (
            <span
              key={i}
              className={`size-4 rounded-full border-2 transition-colors ${
                i < pin.length ? "border-ocean bg-ocean" : "border-border bg-transparent"
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {KEYPAD_KEYS.map((key, i) => {
            if (key === "") {
              return <div key={i} />;
            }
            if (key === "backspace") {
              return (
                <button
                  key={i}
                  type="button"
                  onClick={backspace}
                  disabled={loading || pin.length === 0}
                  className="flex h-14 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                  aria-label="Effacer"
                >
                  <Delete className="size-5" />
                </button>
              );
            }
            return (
              <button
                key={i}
                type="button"
                onClick={() => appendDigit(key)}
                disabled={loading}
                className="h-14 rounded-2xl text-xl font-semibold text-navy transition-colors hover:bg-muted disabled:opacity-50"
              >
                {key}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-center text-sm">
          <label className="flex items-center gap-2 text-muted-foreground">
            <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} disabled={loading} />
            Se souvenir de moi
          </label>
        </div>
      </div>
    </AuthLayout>
  );
}
