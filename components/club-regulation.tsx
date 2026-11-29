import { FileText } from "lucide-react";
import {
  regulationIntro,
  regulationSections,
  regulationTitle,
} from "@/lib/club-regulation";

/** Offered as a download: the security headers can stop in-browser PDF viewers. */
export function ClubRegulation() {
  return (
    <section className="panel">
      <div className="section-head">
        <h2>{regulationTitle}</h2>
        <a
          className="button"
          href="/api/regulation"
          download="Regulamento_Fight_Club.pdf"
        >
          <FileText size={16} />
          Descarregar PDF
        </a>
      </div>
      <div className="stack" style={{ gap: 10, fontSize: 13 }}>
        <p>{regulationIntro}</p>
        {regulationSections.map((section) => (
          <details className="inset" key={section.title}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>
              {section.title}
            </summary>
            <ul style={{ margin: "12px 0 0", paddingLeft: 18 }}>
              {section.items.map((item) => {
                const text = typeof item === "string" ? item : item.text;
                return (
                  <li key={text} style={{ marginTop: 8 }}>
                    {text}
                    {typeof item !== "string" && (
                      <ul style={{ listStyle: "none", paddingLeft: 8 }}>
                        {item.options.map((option) => (
                          <li key={option} style={{ marginTop: 6 }}>
                            {option}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
        <p className="gold">FIGHT CLUB PADEL LEAGUE · ATTACK. DEFEND. EVOLVE. · NEIVA PADEL CLUB</p>
      </div>
    </section>
  );
}
