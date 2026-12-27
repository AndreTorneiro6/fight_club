"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { request } from "@/components/screens/shared";

export function Landing() {
  const [leagueType, setLeagueType] = useState<"men" | "women" | null>(null);
  useEffect(() => {
    let cancelled = false;
    request("/api/auth/landing")
      .then((data: { leagueType?: "men" | "women" | null }) => {
        if (!cancelled)
          setLeagueType(
            data.leagueType === "men" || data.leagueType === "women"
              ? data.leagueType
              : null,
          );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const copy =
    leagueType === "men"
      ? {
          hero: "/landing/hero-men.webp",
          sub: "MEN'S LEAGUE",
          badge: "A ARENA É TUA",
          alt: "Jogador de padel em ação na arena do Neiva Padel Club",
        }
      : leagueType === "women"
        ? {
            hero: "/landing/hero-women.jpg",
            sub: "WOMEN'S LEAGUE",
            badge: "A ARENA É TUA",
            alt: "Jogadora de padel em ação na arena do Neiva Padel Club",
          }
        : {
            hero: "/landing/hero-combined.jpg",
            sub: "MEN'S & WOMEN'S LEAGUE",
            badge: "A ARENA É TUA",
            alt: "Jogadores de padel em ação na arena do Neiva Padel Club",
          };

  return (
    <div className={`landing landing-${leagueType ?? "combined"}`}>
      <div className="landing-art">
        <img src={copy.hero} alt={copy.alt} fetchPriority="high" />
      </div>
      <header>
        <Link href="/" className="landing-brand" aria-label="Fight Club">
          <img
            src="/landing/neiva-mark-white.png"
            alt=""
            width={52}
            height={52}
          />
          <span>
            <strong>FIGHT CLUB</strong>
            <small>NEIVA PADEL CLUB</small>
          </span>
        </Link>
        <Link href="/auth" className="button landing-enter">
          Entrar <ArrowRight size={15} />
        </Link>
      </header>
      <main className="landing-hero">
        <span className="badge gold landing-badge">
          <span className="dot" /> {copy.badge}
        </span>
        <h1 className="landing-wordmark">
          <span className="landing-wordmark-fight">FIGHT</span>
          <span className="landing-wordmark-club">CLUB</span>
        </h1>
        <div className="landing-sub">PADEL LEAGUE</div>
        <div className="landing-league">{copy.sub}</div>
        <p>
          Desafia. Marca. Vence.
          <br />
          Sobe no ranking do Neiva Padel Club.
        </p>
        <div className="landing-divisions">
          <span className="landing-crown gold">
            <Crown size={18} /> OURO
          </span>
          <span className="muted">|</span>
          <span className="landing-crown silver">
            <Crown size={18} /> PRATA
          </span>
          <span className="muted">|</span>
          <span className="landing-crown bronze">
            <Crown size={18} /> BRONZE
          </span>
        </div>
        <Link className="button primary landing-cta" href="/auth">
          ENTRAR NA ARENA <ArrowRight size={17} />
        </Link>
        <small className="landing-motto">Uma vitória é uma vitória.</small>
      </main>
      <footer>
        <span>TRÊS DIVISÕES. UM OBJETIVO. CONQUISTA O TEU LUGAR.</span>
        <span className="landing-credit">
          Desenvolvido por <strong>WBGLabs</strong>
        </span>
      </footer>
    </div>
  );
}
