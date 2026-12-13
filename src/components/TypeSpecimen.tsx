import { FONT_PAIRING, SITE_META } from '../data/portfolio';

const SAMPLE_RULE_PAYLOAD = `{
  "account_id": "acct_sample_042",
  "rule_health": "watch",
  "ai_second_opinion": "expansion_ready",
  "validator_passed": true,
  "disagreement_routed_to": "human_review"
}`;

export function TypeSpecimen() {
  return (
    <section
      id="type-specimen"
      aria-labelledby="type-specimen-heading"
      className="border-t border-hairline px-4 py-12 sm:px-8 sm:py-16"
    >
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-signal">STEP 1 TYPE SPECIMEN</p>
          <h2
            id="type-specimen-heading"
            className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
          >
            Self-hosted typography pairing
          </h2>
        </div>
        <p className="font-mono text-xs text-ink-faint">
          Bundled via @fontsource-variable (zero external font requests)
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-4">
            <div>
              <p className="font-mono text-xs text-ink-faint">PRIMARY SANS</p>
              <p className="mt-1 text-lg font-semibold text-ink">
                {FONT_PAIRING.sans.family}
              </p>
            </div>
            <span className="font-mono text-xs text-ink-muted">
              wght {FONT_PAIRING.sans.weights}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink-muted">
            {FONT_PAIRING.sans.reason}
          </p>

          <div className="mt-6 space-y-5 border-t border-hairline pt-5">
            <div>
              <p className="font-mono text-[11px] text-ink-faint">
                Display / 40px–64px / weight 600 / -0.03em
              </p>
              <p className="mt-1.5 text-[2rem] font-semibold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[2.5rem]">
                {SITE_META.heroTitles.join(' ')}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] text-ink-faint">
                Section Heading / 24px / weight 600 / -0.02em
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
                Two lanes: qualifying new demand and protecting live accounts.
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] text-ink-faint">
                Body / 16px / weight 400 / 1.6 leading / &lt; 70ch
              </p>
              <p className="mt-1 max-w-[65ch] text-base leading-relaxed text-ink-muted">
                Every workflow pairs deterministic rules with bounded AI checks:
                free domains are blocked upstream, boundary scores route to
                human review, and HubSpot writes gate CRM status updates.
              </p>
            </div>

            <div className="flex flex-wrap gap-4 border-t border-hairline pt-4 text-sm text-ink">
              <span className="font-normal">Regular 400</span>
              <span className="font-medium">Medium 500</span>
              <span className="font-semibold">Semibold 600</span>
              <span className="font-bold">Bold 700</span>
            </div>
          </div>
        </div>

        <div className="border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-4">
            <div>
              <p className="font-mono text-xs text-ink-faint">
                DATA &amp; TRACE MONO
              </p>
              <p className="mt-1 font-mono text-lg font-medium text-ink">
                {FONT_PAIRING.mono.family}
              </p>
            </div>
            <span className="font-mono text-xs text-ink-muted">
              wght {FONT_PAIRING.mono.weights}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink-muted">
            {FONT_PAIRING.mono.reason}
          </p>

          <div className="mt-6 space-y-5 border-t border-hairline pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-hairline bg-canvas px-3.5 py-2.5 font-mono text-xs">
              <span className="text-signal">RUN 00:07, STAGE 02</span>
              <span className="tabular-nums text-ink-muted">
                FIT 2/2 | BATCH ~100 | TESTS 9/9
              </span>
            </div>

            <div>
              <p className="font-mono text-[11px] text-ink-faint">
                Tabular numerals &amp; character disambiguation
              </p>
              <p className="mt-1.5 font-mono text-sm tabular-nums text-ink">
                0123456789 &nbsp; O0 I1l &nbsp; {'!== <= =>'}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] text-ink-faint">
                Structured payload / 13px / 1.6 leading
              </p>
              <pre className="mt-1.5 overflow-x-auto border border-hairline bg-canvas p-3.5 font-mono text-[13px] leading-relaxed text-ink-muted">
                <code>{SAMPLE_RULE_PAYLOAD}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
