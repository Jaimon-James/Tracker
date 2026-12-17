interface ComingSoonProps {
  /** Omit when the items span several milestones. */
  milestone?: number;
  title: string;
  items: string[];
}

/** Placeholder card for a feature that a later milestone adds (see docs/ROADMAP.md). */
export function ComingSoon({ milestone, title, items }: ComingSoonProps) {
  return (
    <section className="card coming-soon">
      <p className="eyebrow">
        {milestone ? `Coming in milestone ${milestone}` : 'Coming in later milestones'}
      </p>
      <h2 className="card-title">{title}</h2>
      <ul className="bullet-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
