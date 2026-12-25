import { useId } from "react";

interface LetterPaths {
  body: string;
  hi: string;
  accent: string;
  core: string;
}

const WORDMARK_ORDER = ["e", "n", "u", "k", "i", "M", "K", "C"] as const;
type LetterKey = (typeof WORDMARK_ORDER)[number];

const WORDMARK_PATHS: Record<LetterKey, LetterPaths> = {
  K: {
    body: "M178 8L97 93L83 110L179 211L97 184L82 166L123 181L125 180L107 171L107 162L81 135L65 135L62 131L60 131L36 156L36 184L12 208L12 139L56 93L72 93L100 63L100 52L119 41L115 41L91 52L82 55L80 54L98 35Z M36 30L36 32L13 55L11 31Z M47 31L47 70L37 79L37 105L12 130L12 64L45 31Z",
    hi: "M174 10L161 21L86 100L79 110L83 110L99 126L176 208L161 202L164 200L161 196L155 195L157 193L154 190L155 193L149 191L143 193L132 188L126 188L128 190L125 190L113 186L117 184L114 181L121 182L119 180L124 181L123 183L127 182L125 184L130 183L125 178L132 176L132 173L136 172L137 174L137 171L131 166L131 169L133 169L131 175L117 174L111 170L111 161L83 132L66 132L61 126L33 154L34 182L27 188L24 186L18 187L21 195L12 205L12 158L14 169L15 156L15 141L12 139L56 94L71 94L100 63L102 64L102 53L107 51L109 47L111 48L110 46L113 44L122 40L121 38L89 48L86 51L84 50L99 35Z M33 32L30 32L14 48L14 33L12 31Z M44 34L43 52L44 67L46 56L46 69L43 68L33 79L34 101L36 88L36 105L32 104L14 123L12 128L12 91L13 109L15 96L15 66L12 64Z M86 168L119 180L112 179L112 183L100 182L96 178L97 175Z",
    accent: "M96 54L97 61L89 70L89 73L71 90L60 90L79 67L89 57Z M47 76L47 95L40 101L39 83Z M119 82L103 108L104 113L117 132L117 136L92 108Z M104 169L93 166L70 139L81 138L85 144L89 145L88 147L104 163Z M47 152L47 173L40 179L39 158Z",
    core: "M96 55L96 62L70 90L61 89L89 58Z M46 77L46 96L40 100L40 82Z M115 87L102 108L102 111L115 130L114 132L93 108Z M72 139L81 139L103 165L93 165L76 147Z M46 153L46 173L41 177L40 157Z",
  },
  e: {
    body: "M140 77L170 77L186 93L186 121L144 122L144 132L150 138L161 138L167 132L167 129L186 129L186 139L170 155L140 155L125 140L125 93L140 79Z M144 100L145 109L166 109L166 99L161 94L150 94Z",
    hi: "M141 77L170 77L185 93L183 94L183 118L141 119L141 132L144 132L149 138L162 138L168 130L185 130L182 139L168 152L141 152L129 138L125 139L125 126L127 137L128 125L128 95L125 93Z M141 99L142 110L143 106L144 109L167 109L168 106L169 110L170 99L162 91L149 91Z",
    accent: "",
    core: "",
  },
  n: {
    body: "M183 77L212 77L212 86L221 77L241 77L256 93L255 154L237 172L236 100L231 95L220 95L213 101L213 155L193 155L193 87Z",
    hi: "M185 77L212 77L209 80L210 88L221 77L241 77L255 92L252 95L252 132L254 143L255 125L255 153L251 152L245 159L243 158L237 169L236 145L237 136L239 135L239 99L232 92L218 92L209 101L210 145L212 120L212 154L208 151L197 151L193 154L193 140L194 142L196 140L196 86Z",
    accent: "M230 97L234 101L234 104L223 102L220 105L220 145L215 150L215 104L221 97Z",
    core: "M230 98L233 103L223 101L219 105L219 141L216 142L216 104L221 98Z",
  },
  u: {
    body: "M254 77L282 77L282 131L287 137L298 137L305 130L305 77L325 77L325 146L333 155L306 155L306 147L304 147L298 155L278 155L266 142L264 142L262 140L262 86Z",
    hi: "M256 77L281 77L279 80L279 131L282 131L288 138L298 138L305 130L308 131L308 79L306 77L324 77L322 79L322 146L325 146L332 154L309 151L308 141L301 145L296 152L280 152L265 138L265 85Z",
    accent: "M284 85L288 89L288 127L292 130L298 127L299 88L303 85L303 129L298 135L288 135L282 124Z",
    core: "M285 94L287 95L288 128L291 131L295 131L299 127L299 105L300 96L302 94L302 129L298 134L289 134L284 129Z",
  },
  k: {
    body: "M354 34L355 100L371 77L392 77L374 103L390 118L390 155L370 155L370 125L363 118L361 118L355 125L355 155L335 155L335 53Z",
    hi: "M353 35L352 106L372 77L391 77L384 83L370 103L370 105L374 104L389 118L386 125L387 152L374 151L371 154L373 123L361 114L351 126L352 152L338 151L335 154L335 122L336 136L338 124L338 55L335 53Z",
    accent: "",
    core: "",
  },
  i: {
    body: "M398 51L418 51L418 70L398 70Z M398 77L418 77L418 155L398 155Z",
    hi: "M398 51L417 51L415 53L415 66L401 67L401 54Z M417 77L415 79L415 152L402 151L399 154L398 113L400 127L401 80L398 77Z",
    accent: "",
    core: "",
  },
  M: {
    body: "M417 36L451 37L473 98L496 36L529 36L519 46L519 164L498 185L497 91L473 150L449 91L449 185L428 165L428 47Z",
    hi: "M421 37L450 37L449 42L451 46L452 44L454 46L473 99L494 42L495 40L497 41L496 37L526 37L516 45L518 163L515 162L513 165L510 165L509 170L504 170L505 174L501 176L499 182L498 123L500 136L500 83L497 83L495 87L473 142L450 84L446 84L448 181L442 174L445 172L445 167L440 169L437 165L435 167L432 163L428 164L428 113L429 134L431 123L431 46Z",
    accent: "M457 48L463 51L471 75L473 74L473 76L483 51L489 48L481 74L474 89L471 87L466 76Z M494 106L495 159L490 155L490 113Z M451 107L456 114L456 150L452 159Z",
    core: "M459 50L465 58L472 77L472 84L468 78Z M487 51L483 66L474 86L474 76L483 53Z M493 108L494 155L493 151L491 154L491 113Z M452 110L455 114L455 152L453 156Z",
  },
  C: {
    body: "M638 36L638 38L622 54L594 54L589 60L570 60L551 79L551 93L529 113L529 71L562 36Z M646 38L646 60L615 89L615 68Z M646 158L621 183L562 183L562 181L529 148L529 122L551 101L551 139L571 160L603 160L615 148L615 130L646 130Z M646 167L646 183L630 183Z",
    hi: "M635 37L621 51L593 51L588 57L570 56L549 77L549 90L530 109L530 94L532 99L532 72L530 70L562 37Z M645 39L643 43L643 59L618 82L618 69L616 68Z M645 157L642 156L627 173L621 174L619 176L622 177L620 180L564 180L573 178L567 178L566 175L561 177L533 146L530 147L530 133L532 137L532 123L530 121L549 103L548 139L550 140L551 134L551 140L570 160L603 160L615 147L618 147L618 132L616 130L645 130L643 132L643 153L645 150Z M593 167L612 167L624 154L626 155L627 139L625 139L624 150L623 148L622 150L618 149L618 153L614 155L615 152L612 155L616 158L610 164L596 164Z",
    accent: "M617 57L608 68L575 68L554 88L554 80L572 62L591 62L595 57Z M557 93L559 93L559 135L574 151L605 151L602 157L572 157L556 141L553 135L553 108L554 97Z M627 142L627 152L612 167L599 167L600 165L610 164L624 150L625 142Z",
    core: "M616 58L608 67L604 68L575 67L558 85L557 83L555 84L555 80L571 63L591 63L596 57Z M557 94L559 110L558 136L560 136L574 152L604 152L601 157L573 157L556 140L556 138L558 138L554 137L554 98Z M627 142L627 152L612 167L599 167L600 165L610 164L624 150L625 142Z",
  },
};

const KC_PATHS: LetterPaths = {
  body: "M306 131L208 235L208 237L193 251L190 257L307 382L208 349L187 326L216 335L240 345L243 344L219 332L220 322L188 288L167 288L164 283L162 283L133 313L133 348L102 379L102 293L157 236L176 236L210 199L210 185L236 170L232 170L190 188L187 188L187 186L208 164Z M133 159L104 188L102 188L102 158Z M400 158L378 182L342 182L336 189L311 189L285 216L285 233L256 261L256 204L301 158Z M145 159L145 208L133 219L133 251L104 281L102 281L102 201Z M410 161L410 189L370 229L370 200Z M410 321L378 352L378 354L300 354L256 307L256 272L261 269L262 266L285 244L285 295L310 320L311 323L354 323L354 321L370 306L370 283L410 283Z M410 333L410 354L389 354Z",
  hi: "M302 133L290 142L185 256L189 256L203 270L306 381L292 371L285 371L210 346L199 333L189 327L244 347L247 346L223 330L223 319L190 284L169 284L163 277L129 311L129 340L131 345L132 333L132 347L129 346L106 369L103 377L103 311L104 329L106 317L106 294L103 293L156 237L176 236L211 199L211 187L213 198L214 186L221 182L222 178L239 169L236 168L199 179L190 187L188 186L207 165Z M132 159L123 162L105 181L103 187L103 166L104 174L106 172L106 161L103 158Z M399 158L391 162L376 178L341 178L335 185L310 185L282 214L282 231L261 250L257 259L257 228L259 235L260 226L260 206L257 204L301 158Z M143 161L142 203L145 194L145 207L141 205L129 218L130 248L106 272L103 280L103 222L104 240L106 230L106 202L103 200Z M409 162L406 169L407 180L409 174L409 188L406 187L373 220L370 228L370 210L371 217L373 217L373 202L371 200Z M409 320L405 319L376 350L302 350L261 305L257 306L257 275L259 288L259 274L257 272L285 245L282 251L282 296L284 295L285 275L285 296L311 323L354 323L370 307L370 298L371 306L373 306L374 287L370 283L409 283L406 286L406 307L408 314L409 302Z M346 332L366 332L385 312L385 295L383 295L382 309L362 329L347 330Z",
  accent: "M373 186L360 201L316 201L311 210L307 211L289 228L289 218L297 210L297 206L301 200L317 191L332 191L313 189L338 189L343 187L343 185L351 183Z M206 187L205 203L192 219L175 235L171 232L161 232L175 217L178 210L184 204L186 205L200 189Z M145 214L146 238L137 246L134 230L137 221Z M236 220L216 251L216 261L234 288L233 290L201 255L232 222Z M294 234L296 234L296 260L298 262L298 266L296 266L296 290L301 295L303 294L303 297L306 297L306 300L315 306L317 311L357 311L351 319L342 319L340 321L312 319L306 316L293 302L294 298L289 294L289 288L287 289L287 277L285 287L285 250L287 260L289 239L294 236Z M173 292L187 292L191 293L195 298L197 297L207 308L206 310L210 315L209 317L215 323L215 330L204 327L195 317L192 317Z M385 296L385 312L366 332L348 332L350 330L362 329L382 309L383 298Z M145 308L146 335L137 343L137 331L134 323L137 315Z",
  core: "M372 187L360 200L316 200L290 227L290 218L292 215L314 193L338 193L344 186Z M206 188L206 197L175 231L162 232L188 202L201 189Z M145 215L145 238L137 245L137 222Z M230 227L213 254L213 258L230 283L229 285L202 255Z M294 235L296 257L295 290L316 312L356 312L351 318L313 319L290 294L289 251L290 239Z M174 293L187 293L214 322L215 329L204 326Z M385 297L385 312L366 332L348 332L350 330L358 331L357 329L362 329L382 309L383 298Z M145 309L145 335L138 341L137 316Z",
};

export interface KenukiLogoProps {
  variant?: "wordmark" | "mark" | "squircle";
  compact?: boolean;
  align?: "center" | "left";
  className?: string;
  label?: string;
  decorative?: boolean;
}

export function KenukiLogo({
  variant = "wordmark",
  compact = false,
  align = "center",
  className,
  label = "KenukiMC",
  decorative = false,
}: KenukiLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const a11yProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };

  if (variant === "squircle") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        fill="none"
        className={className}
        {...a11yProps}
      >
        <defs>
          <linearGradient id={`sqbg-${uid}`} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#141122" />
            <stop offset="100%" stopColor="#070910" />
          </linearGradient>
          <radialGradient id={`sqgl-${uid}`} cx="50%" cy="50%" r="54%">
            <stop offset="0%" style={{ stopColor: "var(--accent)", stopOpacity: 0.34 }} />
            <stop offset="100%" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
          </radialGradient>
          <linearGradient id={`sqmet-${uid}`} x1="0" y1="120" x2="0" y2="390" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id={`sqacc-${uid}`} x1="100" y1="130" x2="410" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: "var(--accent)" }} />
            <stop offset="100%" style={{ stopColor: "var(--accent-2)" }} />
          </linearGradient>
          <filter id={`sqf-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="8" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          x="16"
          y="16"
          width="480"
          height="480"
          rx="116"
          fill={`url(#sqbg-${uid})`}
          style={{ stroke: "rgba(var(--accent-rgb), 0.42)" }}
          strokeWidth="8"
        />
        <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#sqgl-${uid})`} />

        <g transform="translate(256,256) scale(1.22) translate(-256,-256)">
          <path d={KC_PATHS.accent} fill={`url(#sqacc-${uid})`} filter={`url(#sqf-${uid})`} />
          <path
            d={KC_PATHS.core}
            style={{ fill: "color-mix(in srgb, var(--accent) 30%, #ffffff)", opacity: 0.9 }}
          />
          <path d={KC_PATHS.body} fill={`url(#sqmet-${uid})`} fillRule="evenodd" />
          <path d={KC_PATHS.hi} fill="#ffffff" fillRule="evenodd" opacity="0.72" />
        </g>
      </svg>
    );
  }

  if (variant === "mark") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="90 120 332 272"
        fill="none"
        className={className}
        {...a11yProps}
      >
        <defs>
          <linearGradient id={`mmet-${uid}`} x1="0" y1="125" x2="0" y2="385" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: "var(--logo-metal-top)" }} />
            <stop offset="55%" style={{ stopColor: "var(--logo-metal-mid)" }} />
            <stop offset="100%" style={{ stopColor: "var(--logo-metal-bot)" }} />
          </linearGradient>
          <linearGradient id={`macc-${uid}`} x1="100" y1="130" x2="410" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: "var(--logo-accent-a)" }} />
            <stop offset="100%" style={{ stopColor: "var(--logo-accent-b)" }} />
          </linearGradient>
          <filter id={`mglow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="7" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path
          d={KC_PATHS.accent}
          fill={`url(#macc-${uid})`}
          filter={`url(#mglow-${uid})`}
          style={{ opacity: "var(--logo-glow-opacity)" }}
        />
        <path
          d={KC_PATHS.core}
          style={{ fill: "var(--logo-accent-core)", opacity: "var(--logo-core-opacity)" }}
        />
        <path d={KC_PATHS.body} fill={`url(#mmet-${uid})`} fillRule="evenodd" />
        <path
          d={KC_PATHS.hi}
          fillRule="evenodd"
          style={{ fill: "var(--logo-metal-hi)", opacity: "var(--logo-metal-hi-opacity)" }}
        />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 660 220"
      fill="none"
      data-compact={compact ? "true" : "false"}
      data-align={align}
      className={`kmc-wordmark ${className ?? ""}`}
      {...a11yProps}
    >
      <defs>
        <linearGradient id={`wmet-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--logo-metal-top)" }} />
          <stop offset="55%" style={{ stopColor: "var(--logo-metal-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-metal-bot)" }} />
        </linearGradient>
        <linearGradient id={`wacc-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--logo-accent-a)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-accent-b)" }} />
        </linearGradient>
        <filter id={`wglow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="5.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {WORDMARK_ORDER.map((letter) => {
        const d = WORDMARK_PATHS[letter];
        const isMid = letter !== "K" && letter !== "C";
        return (
          <g
            key={letter}
            data-l={letter}
            className={isMid ? "kmc-letter kmc-mid" : "kmc-letter"}
          >
            {d.accent && (
              <path
                d={d.accent}
                fill={`url(#wacc-${uid})`}
                filter={`url(#wglow-${uid})`}
                style={{ opacity: "var(--logo-glow-opacity)" }}
              />
            )}
            {d.core && (
              <path
                d={d.core}
                style={{ fill: "var(--logo-accent-core)", opacity: "var(--logo-core-opacity)" }}
              />
            )}
            <path d={d.body} fill={`url(#wmet-${uid})`} fillRule="evenodd" />
            <path
              d={d.hi}
              fillRule="evenodd"
              style={{ fill: "var(--logo-metal-hi)", opacity: "var(--logo-metal-hi-opacity)" }}
            />
          </g>
        );
      })}
    </svg>
  );
}
