export type AuthMarketingVariant = "login" | "forgot" | "reset" | "signup";

const COPY: Record<
  AuthMarketingVariant,
  {
    headline: string;
    support: string;
    outcomes: readonly [string, string, string, string];
  }
> = {
  login: {
    headline: "Your sales day starts here.",
    support:
      "Stay on top of enquiries, follow-ups, conversations, quotes and opportunities from one connected workspace.",
    outcomes: [
      "Capture every enquiry",
      "Know who needs attention next",
      "Keep follow-ups and quotations connected",
      "Manage sales conversations in one place",
    ],
  },
  forgot: {
    headline: "Your sales day starts here.",
    support:
      "Stay on top of enquiries, follow-ups, conversations, quotes and opportunities from one connected workspace.",
    outcomes: [
      "Capture every enquiry",
      "Know who needs attention next",
      "Keep follow-ups and quotations connected",
      "Manage sales conversations in one place",
    ],
  },
  reset: {
    headline: "Your sales day starts here.",
    support:
      "Stay on top of enquiries, follow-ups, conversations, quotes and opportunities from one connected workspace.",
    outcomes: [
      "Capture every enquiry",
      "Know who needs attention next",
      "Keep follow-ups and quotations connected",
      "Manage sales conversations in one place",
    ],
  },
  signup: {
    headline: "Bring your sales process into one system.",
    support:
      "Capture enquiries, organise follow-ups, manage conversations and keep every opportunity moving with SegmiQ.",
    outcomes: [
      "One place for new enquiries",
      "A clear sales pipeline",
      "Follow-ups that stay visible",
      "Conversations connected to the opportunity",
    ],
  },
};

export default function AuthMarketingPanel({
  variant,
}: {
  variant: AuthMarketingVariant;
}) {
  const copy = COPY[variant];
  const [first, second, third, fourth] = copy.outcomes;

  return (
    <aside className="auth-desk-panel" aria-labelledby="sales-day">
      <div className="auth-desk-wash" aria-hidden>
        <span />
        <span />
      </div>
      <div className="auth-desk-cluster">
        <article className="auth-desk-slip">
          <p>{first}</p>
        </article>
        <article className="auth-desk-slip auth-desk-slip-wide">
          <p>{second}</p>
          <p>{third}</p>
        </article>
        <article className="auth-desk-slip auth-desk-slip-lime">
          <p>{fourth}</p>
        </article>
      </div>
      <div className="auth-desk-copy">
        <h2 id="sales-day">{copy.headline}</h2>
        <p>{copy.support}</p>
      </div>
    </aside>
  );
}
