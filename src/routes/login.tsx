import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Delete } from "lucide-react";
import { AuthLayout } from "@/components/app/AuthLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, getPinEmail, login, loginWithPin, type ApiUser } from "@/lib/api";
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

const PIN_LENGTH = 6;
const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "backspace"] as const;

type Mode = "pin" | "password";

function loginErrorMessage(err: unknown, mode: Mode) {
  if (!(err instanceof ApiError)) return "Impossible de se connecter au serveur. Réessayez.";
  switch (err.status) {
    case 401:
      return mode === "pin"
        ? "E-mail ou code PIN incorrect. Si vous n'avez pas encore choisi de code PIN, utilisez votre mot de passe."
        : "E-mail ou mot de passe incorrect.";
    case 403:
      return "Ce compte est désactivé. Contactez votre administrateur.";
    case 423:
      return "Trop de tentatives. Ce compte est bloqué temporairement, réessayez plus tard.";
    case 429:
      return "Trop de tentatives. Patientez une minute avant de réessayer.";
    default:
      return "La connexion a échoué. Réessayez.";
  }
}

function Login() {
  // Password first on a device nobody has used a PIN on: a PIN only exists once its owner set one.
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  // A plain ref, not state: blocks a second submit in the same tick, before React re-renders the
  // disabled buttons — a double tap must not use up two of the account's limited attempts.
  const submittingRef = useRef(false);

  // Read after mount, not during render: localStorage does not exist while server-rendering.
  useEffect(() => {
    const savedEmail = getPinEmail();
    if (savedEmail) {
      setEmail(savedEmail);
      setMode("pin");
    } else {
      emailRef.current?.focus();
    }
  }, []);

  // Inputs are disabled while a request runs, so the PIN field can only take focus again afterwards.
  useEffect(() => {
    if (mode === "pin" && !loading && emailRef.current?.value) pinRef.current?.focus();
  }, [mode, loading]);

  const submit = async (attempt: () => Promise<ApiUser>) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const user = await attempt();
      toast.success("Connexion réussie", {
        description: user.hasPin
          ? `Bienvenue ${user.firstName ?? user.email}`
          : "Choisissez maintenant votre code PIN personnel.",
      });
      // AuthLayout redirects as soon as the current user is set.
    } catch (err) {
      setError(loginErrorMessage(err, mode));
      setPin("");
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const changePin = (value: string) => {
    if (submittingRef.current) return;
    const digits = value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    setPin(digits);
    if (digits.length < PIN_LENGTH) return;
    if (!emailRef.current?.checkValidity()) {
      setPin("");
      setError("Entrez d'abord votre adresse e-mail.");
      emailRef.current?.focus();
      return;
    }
    void submit(() => loginWithPin(email, digits, remember));
  };

  const switchMode = () => {
    setMode(mode === "pin" ? "password" : "pin");
    setPin("");
    setPassword("");
    setError(null);
  };

  return (
    <AuthLayout
      title="Bon retour parmi nous"
      subtitle={
        mode === "pin"
          ? "Entrez votre code PIN pour accéder à votre espace."
          : "Connectez-vous avec votre e-mail et votre mot de passe."
      }
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link to="/rejoindre" className="font-semibold text-ocean underline-offset-4 hover:underline">
            Demander l'accès
          </Link>
        </>
      }
    >
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === "password") void submit(() => login(email, password, remember));
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="login-email">Adresse e-mail</Label>
          <Input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            disabled={loading}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 rounded-xl"
          />
        </div>

        {mode === "password" ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">Mot de passe</Label>
              <Link to="/mot-de-passe-oublie" className="text-sm text-ocean underline-offset-4 hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              disabled={loading}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
        ) : (
          <>
            {/* The visible dots are drawn over a real input, so a physical keyboard works too. */}
            <div className="relative flex justify-center gap-4 rounded-xl py-2 focus-within:ring-2 focus-within:ring-ring">
              <input
                ref={pinRef}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                disabled={loading}
                onChange={(e) => changePin(e.target.value)}
                className="absolute inset-0 cursor-default opacity-0"
                aria-label="Code PIN à 6 chiffres"
              />
              {Array.from({ length: PIN_LENGTH }).map((_, i) => (
                <span
                  key={i}
                  aria-hidden="true"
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
                      onClick={() => changePin(pin.slice(0, -1))}
                      disabled={loading || pin.length === 0}
                      className="flex h-14 items-center justify-center rounded-2xl text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                      aria-label="Effacer"
                    >
                      <Delete className="size-5" aria-hidden="true" />
                    </button>
                  );
                }
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => changePin(pin + key)}
                    disabled={loading}
                    className="h-14 rounded-2xl text-xl font-semibold text-navy transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {mode === "password" ? (
          <Button type="submit" className="h-11 w-full rounded-xl" disabled={loading}>
            {loading ? "Connexion…" : "Se connecter"}
          </Button>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2 text-muted-foreground">
            <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} disabled={loading} />
            Se souvenir de moi
          </label>
          <button
            type="button"
            onClick={switchMode}
            disabled={loading}
            className="font-medium text-ocean underline-offset-4 hover:underline"
          >
            {mode === "pin" ? "Utiliser mon mot de passe" : "Utiliser mon code PIN"}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
