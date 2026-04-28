/**
 * Litigation Power — Ink absoluto, vermelho-sangue como centelha,
 * tipografia agressiva (Anton uppercase massiva). Para bancas de litígio
 * agressivo e crises corporativas. Sullivan & Cromwell em modo guerra.
 */
import type { SiteContent } from "../types"

const PALETTE = {
  surface: "#0A0908", // ink absoluto
  surfaceAlt: "#13110F",
  ink: "#F5F1E8", // bone (texto sobre escuro)
  primary: "#C8102E", // vermelho cardinal
  muted: "#9A8F84",
  contrast: "#FFFFFF",
}

export function renderLitigationPower(c: SiteContent): string {
  const safe = (s: string) => escapeHtml(s)
  const team = c.team
  const testimonials = c.testimonials

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safe(c.metaTitle)}</title>
<meta name="description" content="${safe(c.metaDescription)}">
<meta property="og:title" content="${safe(c.metaTitle)}">
<meta property="og:description" content="${safe(c.metaDescription)}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<script src="https://cdn.tailwindcss.com"></script>
<script>
  tailwind.config = {
    theme: {
      extend: {
        colors: {
          surface: '${PALETTE.surface}',
          'surface-alt': '${PALETTE.surfaceAlt}',
          ink: '${PALETTE.ink}',
          primary: '${PALETTE.primary}',
          muted: '${PALETTE.muted}',
        },
        fontFamily: {
          display: ['Anton', 'sans-serif'],
          sans: ['Inter', 'sans-serif'],
          mono: ['JetBrains Mono', 'monospace'],
        },
      }
    }
  }
</script>
<style>
  html { scroll-behavior: smooth; }
  body { font-family: 'Inter', sans-serif; background: ${PALETTE.surface}; color: ${PALETTE.ink}; }
  .font-display { font-family: 'Anton', sans-serif; letter-spacing: -0.01em; line-height: 0.92; text-transform: uppercase; }
  .font-mono { font-family: 'JetBrains Mono', monospace; }
  .eyebrow { letter-spacing: 0.32em; text-transform: uppercase; font-size: 11px; font-weight: 500; }
  .reveal { opacity: 0; transform: translateY(28px); transition: opacity 1s ease, transform 1s ease; }
  .reveal.in { opacity: 1; transform: none; }
  .stripe { background: repeating-linear-gradient(45deg, transparent 0 12px, rgba(200,16,46,0.06) 12px 13px); }
  .row-area { transition: background 0.4s ease, padding 0.4s ease; }
  .row-area:hover { background: rgba(200,16,46,0.06); padding-left: 1.25rem; }
  .row-area:hover .arrow { transform: translateX(8px); color: ${PALETTE.primary}; }
  .arrow { transition: transform 0.4s ease, color 0.4s ease; }
  .red-blink { animation: red-pulse 2.4s ease-in-out infinite; }
  @keyframes red-pulse {
    0%, 100% { opacity: 0.6; }
    50% { opacity: 1; }
  }
  .scroll-marquee {
    display: flex; gap: 4rem; animation: marquee 38s linear infinite;
  }
  @keyframes marquee {
    0% { transform: translateX(0); } 100% { transform: translateX(-50%); }
  }
</style>
<script type="application/ld+json">
${jsonLd(c)}
</script>
</head>
<body class="antialiased">

<!-- ======================== HEADER ======================== -->
<header class="sticky top-0 z-40 w-full border-b border-ink/10 bg-surface/85 backdrop-blur-md">
  <div class="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4 lg:px-10">
    <a href="#" class="flex items-center gap-3">
      <span class="flex h-7 w-7 items-center justify-center bg-primary font-display text-base text-surface">${safe(c.firmInitial)}</span>
      <span class="font-display text-2xl tracking-tight">${safe(c.firmName)}</span>
    </a>
    <nav class="hidden items-center gap-9 text-[12px] font-medium uppercase tracking-[0.2em] md:flex">
      <a href="#sobre" class="transition-colors hover:text-primary">Sobre</a>
      <a href="#areas" class="transition-colors hover:text-primary">Áreas</a>
      ${team ? '<a href="#equipe" class="transition-colors hover:text-primary">Equipe</a>' : ""}
      <a href="#casos" class="transition-colors hover:text-primary">Casos</a>
      <a href="#contato" class="transition-colors hover:text-primary">Contato</a>
    </nav>
    <a href="#contato" class="hidden items-center gap-2 bg-primary px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-surface transition-transform hover:scale-[1.02] md:inline-flex">
      <span class="h-1.5 w-1.5 rounded-full bg-surface red-blink"></span>
      Caso urgente
    </a>
  </div>
</header>

<!-- ======================== HERO ======================== -->
<section class="relative overflow-hidden bg-surface stripe">
  <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent"></div>
  <div class="mx-auto max-w-[1400px] px-6 pt-20 pb-24 lg:px-10 lg:pt-28 lg:pb-32">
    <div class="reveal">
      <div class="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.28em] text-muted">
        <span class="h-px w-12 bg-primary"></span>
        ${safe(c.heroEyebrow)}
      </div>
      <h1 class="mt-10 font-display text-[18vw] leading-[0.85] sm:text-[14vw] lg:text-[11vw] xl:text-[180px]">
        ${renderHeadlineMassive(c.heroHeadline, c.heroHighlight)}
      </h1>
      <div class="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <p class="text-pretty text-[18px] leading-[1.55] text-ink/80 lg:col-span-6 lg:text-[19px]">${safe(c.heroSubhead)}</p>
        <div class="lg:col-span-6 lg:flex lg:flex-col lg:items-end lg:justify-end">
          <div class="flex flex-wrap items-center gap-3">
            <a href="#contato" class="group inline-flex items-center gap-3 bg-primary px-7 py-4 text-[13px] font-medium uppercase tracking-[0.2em] text-surface transition-colors hover:bg-ink hover:text-primary">
              ${safe(c.ctaPrimaryLabel)}
              <i data-lucide="arrow-right" class="h-4 w-4 transition-transform group-hover:translate-x-1"></i>
            </a>
            <a href="#areas" class="inline-flex items-center gap-2 border-2 border-ink/30 px-7 py-3.5 text-[13px] font-medium uppercase tracking-[0.2em] text-ink transition-colors hover:border-primary hover:text-primary">
              ${safe(c.ctaSecondaryLabel)}
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
  <!-- Stats bar -->
  <div class="border-t-2 border-primary bg-surface-alt">
    <div class="mx-auto grid max-w-[1400px] grid-cols-2 gap-px bg-ink/15 lg:grid-cols-${c.stats.length || 2}">
      ${c.stats
        .map(
          (s, i) => `
        <div class="flex flex-col gap-1 bg-surface-alt p-7 lg:p-9">
          <span class="font-mono text-[10px] uppercase tracking-[0.28em] text-primary">${String(i + 1).padStart(2, "0")} /</span>
          <span class="font-display text-5xl text-ink lg:text-6xl">${safe(s.value)}</span>
          <span class="text-[12px] uppercase tracking-[0.16em] text-muted">${safe(s.label)}</span>
        </div>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ======================== TRUST MARQUEE ======================== -->
<section class="border-y border-ink/10 bg-surface py-5 overflow-hidden">
  <div class="scroll-marquee whitespace-nowrap font-display text-2xl text-ink/30">
    ${[...c.trustVehicles, ...c.trustVehicles].map((v) => `<span>${safe(v)}</span><span class="text-primary">/</span>`).join("")}
  </div>
</section>

<!-- ======================== SOBRE ======================== -->
<section id="sobre" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="grid grid-cols-1 gap-16 lg:grid-cols-12 lg:gap-20">
      <div class="reveal lg:col-span-5">
        <div class="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">${safe(c.aboutEyebrow)}</div>
        <h2 class="mt-6 font-display text-6xl leading-[0.95] sm:text-7xl">
          ${safe(c.aboutTitle)}
        </h2>
        <div class="mt-8 h-1 w-20 bg-primary"></div>
      </div>
      <div class="reveal space-y-7 text-[16.5px] leading-[1.75] text-ink/80 lg:col-span-7">
        ${c.aboutBody.map((p) => `<p>${safe(p)}</p>`).join("")}
      </div>
    </div>
  </div>
</section>

<!-- ======================== ÁREAS ======================== -->
<section id="areas" class="relative bg-surface-alt py-24 lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="reveal mb-14 flex flex-col gap-3">
      <span class="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">${safe(c.areasEyebrow)}</span>
      <h2 class="font-display text-6xl leading-[0.95] sm:text-7xl lg:text-8xl">
        ${safe(c.areasTitle)}
      </h2>
    </div>
    <div class="border-t border-ink/15">
      ${c.areas
        .map(
          (a, i) => `
        <a href="#contato" class="row-area group flex items-center gap-6 border-b border-ink/15 py-7 lg:gap-10 lg:py-9">
          <span class="font-mono text-[11px] tracking-[0.2em] text-primary">${String(i + 1).padStart(2, "0")}</span>
          <i data-lucide="${safe(a.icon)}" class="h-5 w-5 shrink-0 text-ink/50 transition-colors group-hover:text-primary"></i>
          <div class="flex-1">
            <h3 class="font-display text-3xl leading-tight lg:text-5xl">${safe(a.title)}</h3>
            <p class="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">${safe(a.desc)}</p>
          </div>
          <i data-lucide="arrow-up-right" class="arrow h-5 w-5 shrink-0 text-ink/40"></i>
        </a>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ======================== PILARES (timeline) ======================== -->
<section id="casos" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="reveal mb-16 max-w-3xl">
      <span class="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">${safe(c.pillarsEyebrow)}</span>
      <h2 class="mt-4 font-display text-6xl leading-[0.95] sm:text-7xl">
        ${safe(c.pillarsTitle)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-px bg-ink/15 lg:grid-cols-${c.pillars.length || 3}">
      ${c.pillars
        .map(
          (p, i) => `
        <div class="reveal relative bg-surface p-9 lg:p-12">
          <div class="absolute left-0 top-0 h-1 w-12 bg-primary"></div>
          <span class="font-display text-[80px] leading-none text-primary lg:text-[120px]">${safe(p.num)}</span>
          <h3 class="mt-6 font-display text-2xl lg:text-3xl">${safe(p.title)}</h3>
          <p class="mt-4 text-[14.5px] leading-relaxed text-muted">${safe(p.desc)}</p>
        </div>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

${
  team
    ? `
<!-- ======================== EQUIPE ======================== -->
<section id="equipe" class="relative bg-surface-alt py-24 lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="reveal mb-16">
      <span class="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">${safe(team.eyebrow)}</span>
      <h2 class="mt-4 font-display text-6xl leading-[0.95] sm:text-7xl">${safe(team.title)}</h2>
    </div>
    <div class="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-${Math.min(team.members.length, 4)}">
      ${team.members
        .map(
          (m, i) => `
        <article class="reveal group relative overflow-hidden">
          <div class="aspect-[3/4] overflow-hidden bg-ink">
            <img src="${safe(m.photo)}" alt="${safe(m.name)}" class="h-full w-full object-cover grayscale transition-all duration-700 group-hover:grayscale-0 group-hover:scale-105" loading="lazy" />
          </div>
          <div class="mt-5 flex items-baseline gap-3">
            <span class="font-mono text-[11px] text-primary">${String(i + 1).padStart(2, "0")}</span>
            <h3 class="font-display text-2xl">${safe(m.name)}</h3>
          </div>
          <span class="mt-2 block text-[12px] uppercase tracking-[0.18em] text-muted">${safe(m.role)}</span>
          <p class="mt-3 text-[13.5px] leading-relaxed text-ink/75">${safe(m.bio)}</p>
        </article>
      `,
        )
        .join("")}
    </div>
  </div>
</section>
`
    : ""
}

${
  testimonials
    ? `
<!-- ======================== DEPOIMENTOS ======================== -->
<section class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="reveal mb-16">
      <span class="font-mono text-[11px] uppercase tracking-[0.28em] text-primary">${safe(testimonials.eyebrow)}</span>
      <h2 class="mt-4 font-display text-6xl leading-[0.95] sm:text-7xl">${safe(testimonials.title)}</h2>
    </div>
    <div class="space-y-12 lg:space-y-16">
      ${testimonials.items
        .map(
          (t, i) => `
        <figure class="reveal grid grid-cols-1 gap-8 border-t border-ink/15 pt-12 lg:grid-cols-12 lg:gap-12">
          <div class="lg:col-span-2 font-mono text-[11px] tracking-[0.28em] text-primary">— ${String(i + 1).padStart(2, "0")}</div>
          <blockquote class="lg:col-span-7">
            <p class="font-display text-3xl leading-[1.15] sm:text-4xl lg:text-5xl">"${safe(t.quote)}"</p>
          </blockquote>
          <figcaption class="lg:col-span-3 lg:border-l lg:border-ink/15 lg:pl-7">
            <div class="font-display text-xl">${safe(t.author)}</div>
            <div class="mt-2 text-[12px] uppercase tracking-[0.18em] text-muted">${safe(t.role)}</div>
          </figcaption>
        </figure>
      `,
        )
        .join("")}
    </div>
  </div>
</section>
`
    : ""
}

<!-- ======================== CTA FINAL ======================== -->
<section id="contato" class="relative overflow-hidden bg-primary py-24 text-surface lg:py-32">
  <div class="mx-auto max-w-[1400px] px-6 lg:px-10">
    <div class="reveal">
      <div class="font-mono text-[11px] uppercase tracking-[0.28em] text-surface/70">${safe(c.ctaFinalEyebrow)}</div>
      <h2 class="mt-6 max-w-5xl font-display text-7xl leading-[0.92] sm:text-8xl lg:text-[10rem]">
        ${safe(c.ctaFinalTitle)}
      </h2>
      <p class="mt-10 max-w-2xl text-[18px] leading-[1.55] text-surface/85">${safe(c.ctaFinalSubhead)}</p>
      <div class="mt-12 grid grid-cols-1 gap-7 border-t border-surface/25 pt-12 lg:grid-cols-3">
        ${
          c.contact.email
            ? `<div><div class="font-mono text-[11px] uppercase tracking-[0.28em] text-surface/70">E-mail</div><div class="mt-2 font-display text-2xl">${safe(c.contact.email)}</div></div>`
            : ""
        }
        ${
          c.contact.phone
            ? `<div><div class="font-mono text-[11px] uppercase tracking-[0.28em] text-surface/70">Plantão 24h</div><div class="mt-2 font-display text-2xl">${safe(c.contact.phone)}</div></div>`
            : ""
        }
        ${
          c.contact.city
            ? `<div><div class="font-mono text-[11px] uppercase tracking-[0.28em] text-surface/70">Sede</div><div class="mt-2 font-display text-2xl">${safe(c.contact.city)}</div></div>`
            : ""
        }
      </div>
    </div>
  </div>
</section>

<!-- ======================== FOOTER ======================== -->
<footer class="border-t border-ink/10 bg-surface">
  <div class="mx-auto max-w-[1400px] px-6 py-14 lg:px-10">
    <div class="flex flex-col items-start justify-between gap-10 lg:flex-row">
      <div>
        <div class="flex items-center gap-3">
          <span class="flex h-8 w-8 items-center justify-center bg-primary font-display text-lg text-surface">${safe(c.firmInitial)}</span>
          <span class="font-display text-2xl">${safe(c.firmName)}</span>
        </div>
        <p class="mt-4 max-w-md text-[14px] leading-relaxed text-muted">${safe(c.footerTagline)}</p>
      </div>
      <div class="flex flex-col items-start gap-2 text-[11px] uppercase tracking-[0.22em] text-muted lg:items-end">
        <span>© ${new Date().getFullYear()} ${safe(c.firmName)}</span>
        <span>${safe(c.oabNumber)}</span>
        <span class="text-primary">Powered by Better Call AI</span>
      </div>
    </div>
  </div>
</footer>

<script src="https://unpkg.com/lucide@latest/dist/umd/lucide.min.js"></script>
<script>
  if (window.lucide) lucide.createIcons();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('in'); });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
</script>
</body>
</html>`
}

function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function renderHeadlineMassive(headline: string, highlight: string): string {
  const safe = escapeHtml(headline)
  if (!highlight) return safe
  const safeHighlight = escapeHtml(highlight)
  return safe.replace(
    safeHighlight,
    `<span class="text-primary">${safeHighlight}</span>`,
  )
}

function jsonLd(c: SiteContent): string {
  const entity = {
    "@context": "https://schema.org",
    "@type": "LegalService",
    name: c.firmName,
    description: c.metaDescription,
    areaServed: c.contact.city ?? "Brasil",
    telephone: c.contact.phone,
    email: c.contact.email,
  }
  return JSON.stringify(entity, null, 2)
}
