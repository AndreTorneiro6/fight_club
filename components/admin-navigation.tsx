"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  ClipboardList,
  Coins,
  CreditCard,
  Dices,
  FileClock,
  Gamepad2,
  Handshake,
  Home,
  IdCard,
  Image,
  Lightbulb,
  ListOrdered,
  Mail,
  MapPin,
  Repeat,
  Route,
  Scale,
  Shuffle,
  SkipForward,
  Sparkles,
  Swords,
  Target,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { adminFeature, adminMenu } from "@/lib/admin-sections";

const icons: Record<string, LucideIcon> = {
  summary: Home,
  week: ClipboardList,
  games: CalendarDays,
  challenges: Swords,
  results: Check,
  rankings: ListOrdered,
  matchmaking: Shuffle,
  weekly: Repeat,
  turnover: SkipForward,
  placement: Route,
  simulation: Dices,
  posters: Image,
  players: Users,
  registration: Mail,
  partners: UsersRound,
  payments: CreditCard,
  album: BookOpen,
  notifications: Bell,
  voting: Target,
  coins: Coins,
  engagement: IdCard,
  gamification: Gamepad2,
  photos: Camera,
  sponsors: Handshake,
  notes: Lightbulb,
  rules: Scale,
  courts: MapPin,
  audit: FileClock,
  changelog: Sparkles,
};

/** Every admin tool, grouped: the sidebar on computers, "Ferramentas" on phones. */
export default function AdminNavigation({
  tab,
  allOpen,
  onNavigate,
}: {
  tab: string;
  allOpen?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const current = adminFeature(tab);
  const item = (id: string, label: string, active = tab === id) => {
    const Icon = icons[id] ?? Home;
    return (
      <button
        type="button"
        key={id}
        className={`nav-link ${active ? "active" : ""}`}
        aria-current={active ? "page" : undefined}
        onClick={() => {
          onNavigate?.();
          router.push(`/admin?tab=${id}`, { scroll: false });
        }}
      >
        <Icon size={17} aria-hidden="true" />
        {label}
      </button>
    );
  };
  return (
    <nav className="admin-navigation" aria-label="Secções da administração">
      {item("summary", "Resumo")}
      {adminMenu.map((group) => (
        <details
          key={group.label}
          open={
            allOpen ||
            group.label !== "Configuração" ||
            group.features.some((feature) => feature === current)
          }
        >
          <summary>{group.label}</summary>
          <div>
            {group.features.map((feature) =>
              item(feature.views[0][0], feature.label, feature === current),
            )}
          </div>
        </details>
      ))}
    </nav>
  );
}

/** Keeps the open tab visible on narrow screens without moving the page. */
function reveal(tab: HTMLElement | null) {
  const row = tab?.parentElement;
  if (tab && row) row.scrollLeft = tab.offsetLeft - row.offsetLeft - 8;
}

/** The screens of the current feature, shown above the page. */
export function AdminTabs({ tab }: { tab: string }) {
  const views = adminFeature(tab)?.views;
  if (!views || views.length < 2) return null;
  return (
    <nav className="admin-tabs" aria-label="Separadores">
      {views.map(([id, label]) => (
        <Link
          key={id}
          href={`/admin?tab=${id}`}
          scroll={false}
          ref={tab === id ? reveal : undefined}
          aria-current={tab === id ? "page" : undefined}
          className={`button ${tab === id ? "primary" : ""}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
