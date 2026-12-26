"use client";

import { useRouter } from "next/navigation";
import {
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
import { adminGroups } from "@/lib/admin-sections";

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
  const item = (id: string, label: string) => {
    const Icon = icons[id] ?? Home;
    return (
      <button
        type="button"
        key={id}
        className={`nav-link ${tab === id ? "active" : ""}`}
        aria-current={tab === id ? "page" : undefined}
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
      {adminGroups.map((group) => (
        <details
          key={group.label}
          open={
            allOpen ||
            group.label !== "Configuração" ||
            group.items.some(([id]) => id === tab)
          }
        >
          <summary>{group.label}</summary>
          <div>{group.items.map(([id, label]) => item(id, label))}</div>
        </details>
      ))}
    </nav>
  );
}
