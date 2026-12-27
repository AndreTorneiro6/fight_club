"use client";
import { Logo } from "./shared";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { request } from "@/components/screens/shared";

export function Auth({
  googleEnabled,
  demo,
}: {
  googleEnabled: boolean;
  demo: boolean;
}) {
  const router = useRouter(),
    [mode, setMode] = useState("login"),
    [showPassword, setShowPassword] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [token, setToken] = useState(""),
    [invitation, setInvitation] = useState(""),
    [invitationSetup, setInvitationSetup] = useState(false),
    [leagueType, setLeagueType] = useState<"men" | "women" | null>(null);
  useEffect(() => {
    setReady(true);
    const q = new URLSearchParams(location.search),
      t = q.get("token"),
      invite = q.get("invite") ?? "";
    if (invite) {
      setInvitation(invite);
      setMode("register");
    }
    if (q.get("error") === "invite_required")
      setError(
        "Cria primeiro uma conta com email e palavra-passe. Sem convite, a entrada na liga precisa da aprovação do clube.",
      );
    if (q.get("purpose") === "invite") setInvitationSetup(true);
    if (q.has("password") || q.has("email")) {
      q.delete("password");
      q.delete("email");
      history.replaceState(
        history.state,
        "",
        location.pathname + (q.size ? "?" + q.toString() : ""),
      );
    }
    if (t) {
      if (q.get("purpose") === "verify") {
        void request("/api/auth/verify", { token: t })
          .then((res) => setMessage(res.message))
          .catch((e) => setError(e.message));
      } else {
        setToken(t);
        setMode("reset");
      }
    }
    // The running season decides the men's, women's or combined look. It is
    // also kept on this device so the app opens with the same arena next time.
    const remembered = (() => {
      try {
        return localStorage.getItem("fightclub-leaguetype");
      } catch {
        return null;
      }
    })();
    if (remembered === "men" || remembered === "women")
      setLeagueType(remembered);
    request(
      `/api/auth/landing${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`,
    )
      .then((data: { leagueType?: "men" | "women" | null }) => {
        const type =
          data.leagueType === "men" || data.leagueType === "women"
            ? data.leagueType
            : null;
        setLeagueType(type);
        try {
          if (type) localStorage.setItem("fightclub-leaguetype", type);
          else localStorage.removeItem("fightclub-leaguetype");
        } catch {}
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    setShowPassword(false);
  }, [mode]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await request(`/api/auth/${mode}`, {
        ...data,
        token,
        ...(mode === "register" || invitationSetup
          ? {
              invite: invitation || undefined,
              privacyAccepted: data.privacyAccepted === "on",
            }
          : {}),
      });
      if (mode === "forgot" || res.pending) {
        setMessage(res.message);
        if (res.pending) setMode("login");
      } else {
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(
          next && /^\/(?:apostas|caderneta)(?:[?#]|$)/.test(next)
            ? next
            : "/inicio",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className={`center-screen auth-main ${leagueType ? `auth-${leagueType}` : ""}`}
    >
      <div className="panel auth-panel stack">
        <Link href="/">
          <Logo />
        </Link>
        <div className="divider" />
        <div>
          <div className="eyebrow gold">
            {leagueType === "men"
              ? "BEM-VINDO À ARENA MASCULINA"
              : leagueType === "women"
                ? "BEM-VINDO À ARENA FEMININA"
                : "BEM-VINDO À ARENA"}
          </div>
          <h1 style={{ fontSize: 37, marginTop: 10 }}>
            {mode === "register"
              ? "Conquista o teu lugar"
              : mode === "forgot"
                ? "Recuperar acesso"
                : mode === "reset"
                  ? "Define o teu acesso"
                  : "O próximo desafio espera."}
          </h1>
          <p style={{ fontSize: 12, marginTop: 10 }}>
            A tua liga. Os teus desafios. O teu ranking.
          </p>
        </div>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {message && <div className="success">{message}</div>}
        <noscript>
          <p className="error">
            Ativa o JavaScript para iniciar sessão de forma segura.
          </p>
        </noscript>
        <form method="post" action={`/api/auth/${mode}`} onSubmit={submit}>
          {["register", "reset"].includes(mode) && (
            <label>
              Nome
              <input name="name" autoComplete="name" required minLength={2} />
            </label>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
          )}
          {mode !== "forgot" && (
            <div className="password-field">
              <label htmlFor="auth-password">Palavra-passe</label>
              <div className="password-input">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  minLength={mode === "login" ? 1 : 10}
                  maxLength={72}
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={
                    showPassword
                      ? "Ocultar palavra-passe"
                      : "Mostrar palavra-passe"
                  }
                  aria-controls="auth-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? (
                    <EyeOff size={20} aria-hidden="true" />
                  ) : (
                    <Eye size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
              {mode !== "login" && <small>Mínimo de 10 caracteres.</small>}
            </div>
          )}
          {(mode === "register" || invitationSetup) && (
            <>
              <p>
                {mode === "register"
                  ? invitation
                    ? "O convite do clube valida a tua inscrição para a liga indicada. O clube atribui a tua categoria e confirma a entrada."
                    : "Depois de confirmares o email, o clube aprova a tua inscrição e atribui a tua categoria."
                  : "O clube atribui a tua categoria e confirma a entrada na liga."}
              </p>
              <label className="check">
                <input type="checkbox" name="privacyAccepted" required />
                Li a{" "}
                <a
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  informação de privacidade
                </a>{" "}
                e compreendo como os meus dados são usados na liga.
              </label>
            </>
          )}
          <button disabled={busy || !ready} className="primary wide">
            {busy
              ? "Aguarda…"
              : mode === "login"
                ? "Entrar na arena"
                : mode === "register"
                  ? "Criar conta"
                  : mode === "forgot"
                    ? "Enviar instruções"
                    : "Guardar e entrar"}
            <ArrowRight size={15} />
          </button>
        </form>
        {mode === "login" && (
          <>
            {googleEnabled && (
              <a className="button wide" href="/api/auth/google">
                Continuar com Google
              </a>
            )}
            <button
              className="ghost small"
              onClick={() => {
                setMode("forgot");
                setError("");
              }}
            >
              Esqueci-me da palavra-passe
            </button>
          </>
        )}
        <div className="center">
          <small>{mode === "login" ? "Ainda não tens conta? " : ""}</small>
          <button
            className="ghost small"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
              setMessage("");
            }}
          >
            {mode === "login" ? "Criar conta" : "Voltar à entrada"}
          </button>
        </div>
        {demo && (
          <div className="inset">
            <div className="eyebrow gold">CONTAS DE DEMONSTRAÇÃO</div>
            <p style={{ fontSize: 12, marginTop: 8 }}>
              Admin: admin@fightclub.local
              <br />
              Jogador: jogador@fightclub.local
              <br />
              Adversário: adversario@fightclub.local
              <br />
              Palavra-passe: <strong>FightClub2026!</strong>
            </p>
          </div>
        )}
        <small className="center">Neiva Padel Club · Portugal</small>
      </div>
    </main>
  );
}
