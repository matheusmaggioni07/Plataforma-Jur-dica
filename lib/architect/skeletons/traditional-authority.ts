/**
 * Tradição & Autoridade — Marfim, marinho profundo, bordô como acento.
 * Para bancas tradicionais, full-service, com décadas de história.
 * Referência: Pinheiro Neto, Mattos Filho.
 */
import type { SiteContent } from "../types"

const PALETTE = {
  surface: "#FAF7F0", // marfim
  surfaceAlt: "#F0EBDC",
  ink: "#0F2F5C", // marinho profundo
  primary: "#7A1F2B", // bordô
  muted: "#5A6478",
  contrast: "#FFFFFF",
}

export function renderTraditionalAuthority(c: SiteContent): string {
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
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=Source+Sans+3:wght@300;400;500;600&display=swap" rel="stylesheet">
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
          serif: ['Playfair Display', 'serif'],
          sans: ['Source Sans 3', 'sans-serif'],
        },
      }
    }
  }
</script>
<style>
  html { scroll-behavior: smooth; }
  body { font-family: 'Source Sans 3', sans-serif; background: ${PALETTE.surface}; color: ${PALETTE.ink}; }
  .font-display { font-family: 'Playfair Display', serif; letter-spacing: -0.015em; }
  .eyebrow { letter-spacing: 0.34em; text-transform: uppercase; font-size: 11px; font-weight: 500; }
  .reveal { opacity: 0; transform: translateY(22px); transition: opacity 1s ease, transform 1s ease; }
  .reveal.in { opacity: 1; transform: none; }
  .ornament-rule {
    display: flex; align-items: center; justify-content: center; gap: 1rem;
  }
  .ornament-rule::before, .ornament-rule::after {
    content: ""; height: 1px; flex: 1; background: linear-gradient(90deg, transparent, ${PALETTE.ink}40, transparent);
  }
  .double-border { border: 1px solid ${PALETTE.ink}; box-shadow: inset 0 0 0 5px ${PALETTE.surface}, inset 0 0 0 6px ${PALETTE.ink}25; }
  .area-card { transition: transform 0.4s ease, box-shadow 0.4s ease; }
  .area-card:hover { transform: translateY(-3px); box-shadow: 0 18px 40px -16px rgba(15,47,92,0.25); }
</style>
<script type="application/ld+json">${jsonLd(c)}</script>
</head>
<body class="antialiased">

<!-- ======================== HEADER ======================== -->
<header class="sticky top-0 z-40 w-full border-b border-ink/15 bg-surface/90 backdrop-blur-md">
  <div class="mx-auto max-w-[1280px] px-6 py-4 lg:px-10 lg:py-5">
    <div class="flex items-center justify-between">
      <a href="#" class="flex flex-col leading-tight">
        <span class="font-display text-xl font-semibold tracking-tight text-ink lg:text-2xl">${safe(c.firmName)}</span>
        <span class="eyebrow text-muted">${safe(c.firmSubtitle)}</span>
      </a>
      <nav class="hidden items-center gap-9 text-[13px] font-medium text-ink md:flex">
        <a href="#sobre" class="transition-colors hover:text-primary">Sobre</a>
        <a href="#areas" class="transition-colors hover:text-primary">Áreas</a>
        ${team ? '<a href="#equipe" class="transition-colors hover:text-primary">Sócios</a>' : ""}
        <a href="#metodo" class="transition-colors hover:text-primary">Método</a>
        <a href="#contato" class="transition-colors hover:text-primary">Contato</a>
      </nav>
      <a href="#contato" class="hidden items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[12px] font-medium uppercase tracking-[0.16em] text-surface transition-colors hover:bg-primary md:inline-flex">
        Agendar consulta
      </a>
    </div>
  </div>
</header>

<!-- ======================== HERO ======================== -->
<section class="relative overflow-hidden bg-surface">
  <div class="absolute inset-0 opacity-[0.04]"
       style="background-image: radial-gradient(circle at 1px 1px, ${PALETTE.ink} 1px, transparent 0); background-size: 24px 24px;"></div>
  <div class="relative mx-auto max-w-[1100px] px-6 pt-20 pb-24 text-center lg:px-10 lg:pt-32 lg:pb-32">
    <div class="reveal">
      <!-- Selo decorativo -->
      <div class="mb-10 flex justify-center">
        <div class="double-border flex h-20 w-20 items-center justify-center rounded-full lg:h-24 lg:w-24">
          <span class="font-display text-3xl font-semibold text-ink lg:text-4xl">${safe(c.firmInitial)}</span>
        </div>
      </div>
      <span class="eyebrow text-primary">${safe(c.heroEyebrow)}</span>
      <h1 class="mx-auto mt-6 max-w-4xl font-display text-5xl font-semibold leading-[1.1] text-ink sm:text-6xl lg:text-7xl xl:text-[80px]">
        ${highlightHeadline(c.heroHeadline, c.heroHighlight)}
      </h1>
      <div class="ornament-rule mx-auto mt-10 w-24"></div>
      <p class="mx-auto mt-8 max-w-2xl text-pretty text-[17px] leading-[1.7] text-muted">${safe(c.heroSubhead)}</p>
      <div class="mt-10 flex flex-wrap items-center justify-center gap-3">
        <a href="#contato" class="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-[13px] font-medium uppercase tracking-[0.16em] text-surface transition-colors hover:bg-primary">
          ${safe(c.ctaPrimaryLabel)}
        </a>
        <a href="#areas" class="inline-flex items-center gap-2 rounded-full border border-ink/30 px-7 py-3.5 text-[13px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-surface">
          ${safe(c.ctaSecondaryLabel)}
        </a>
      </div>
    </div>
  </div>
</section>

<!-- ======================== TRUST + STATS ======================== -->
<section class="border-y border-ink/15 bg-surface-alt/60">
  <div class="mx-auto max-w-[1280px] px-6 py-14 lg:px-10">
    <div class="grid grid-cols-2 gap-y-10 sm:grid-cols-${Math.max(c.stats.length, 4)}">
      ${c.stats
        .map(
          (s) => `
        <div class="border-r border-ink/15 px-6 text-center last:border-r-0">
          <div class="font-display text-5xl font-semibold text-ink lg:text-6xl">${safe(s.value)}</div>
          <div class="mt-2 eyebrow text-muted">${safe(s.label)}</div>
        </div>
      `,
        )
        .join("")}
    </div>
    <div class="mt-12 ornament-rule mx-auto w-24"></div>
    <div class="mt-7 flex flex-wrap items-center justify-center gap-x-9 gap-y-3 text-[12px] font-medium uppercase tracking-[0.22em] text-ink/55">
      ${c.trustVehicles.map((v) => `<span>${safe(v)}</span>`).join("")}
    </div>
  </div>
</section>

<!-- ======================== SOBRE ======================== -->
<section id="sobre" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-20">
      <div class="reveal lg:col-span-5">
        <div class="aspect-[4/5] overflow-hidden rounded-sm bg-surface-alt">
          <img src="https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=900&q=80&auto=format&fit=crop"
               alt="Salão clássico de escritório de advocacia"
               class="h-full w-full object-cover sepia-[0.18]" loading="lazy" />
        </div>
      </div>
      <div class="reveal lg:col-span-7 lg:py-8">
        <span class="eyebrow text-primary">${safe(c.aboutEyebrow)}</span>
        <h2 class="mt-5 font-display text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
          ${safe(c.aboutTitle)}
        </h2>
        <div class="mt-8 space-y-6 text-[16.5px] leading-[1.78] text-muted">
          ${c.aboutBody.map((p) => `<p>${safe(p)}</p>`).join("")}
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ======================== ÁREAS ======================== -->
<section id="areas" class="relative bg-surface-alt/40 py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-14 text-center">
      <span class="eyebrow text-primary">${safe(c.areasEyebrow)}</span>
      <h2 class="mx-auto mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
        ${safe(c.areasTitle)}
      </h2>
      <div class="ornament-rule mx-auto mt-7 w-24"></div>
      ${c.areasIntro ? `<p class="mx-auto mt-7 max-w-2xl text-[15.5px] leading-relaxed text-muted">${safe(c.areasIntro)}</p>` : ""}
    </div>
    <div class="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-${Math.min(c.areas.length, 4)}">
      ${c.areas
        .map(
          (a) => `
        <article class="area-card flex flex-col gap-5 rounded-sm border border-ink/15 bg-surface p-7 lg:p-8">
          <span class="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-surface">
            <i data-lucide="${safe(a.icon)}" class="h-5 w-5"></i>
          </span>
          <h3 class="font-display text-xl font-semibold text-ink lg:text-2xl">${safe(a.title)}</h3>
          <p class="text-[14.5px] leading-relaxed text-muted">${safe(a.desc)}</p>
          <div class="mt-auto h-px w-12 bg-primary"></div>
        </article>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ======================== PILARES ======================== -->
<section id="metodo" class="relative bg-ink py-24 text-surface lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-16 text-center">
      <span class="eyebrow text-primary/90">${safe(c.pillarsEyebrow)}</span>
      <h2 class="mx-auto mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">
        ${safe(c.pillarsTitle)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-12 lg:grid-cols-${c.pillars.length || 3} lg:gap-16">
      ${c.pillars
        .map(
          (p) => `
        <div class="reveal flex flex-col items-center gap-5 text-center">
          <div class="flex h-20 w-20 items-center justify-center rounded-full border border-primary/40 font-display text-2xl font-semibold italic text-primary">
            ${safe(p.num)}
          </div>
          <h3 class="font-display text-2xl font-semibold lg:text-3xl">${safe(p.title)}</h3>
          <p class="max-w-sm text-[15px] leading-relaxed text-surface/70">${safe(p.desc)}</p>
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
<section id="equipe" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-16 text-center">
      <span class="eyebrow text-primary">${safe(team.eyebrow)}</span>
      <h2 class="mx-auto mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
        ${safe(team.title)}
      </h2>
      <div class="ornament-rule mx-auto mt-7 w-24"></div>
    </div>
    <div class="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-${Math.min(team.members.length, 4)}">
      ${team.members
        .map(
          (m) => `
        <article class="reveal text-center">
          <div class="mx-auto aspect-[3/4] max-w-[280px] overflow-hidden rounded-sm bg-surface-alt">
            <img src="${safe(m.photo)}" alt="${safe(m.name)}" class="h-full w-full object-cover sepia-[0.12]" loading="lazy" />
          </div>
          <h3 class="mt-5 font-display text-xl font-semibold text-ink">${safe(m.name)}</h3>
          <span class="mt-1 block eyebrow text-primary">${safe(m.role)}</span>
          <p class="mt-3 text-[14px] leading-relaxed text-muted">${safe(m.bio)}</p>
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
<section class="relative bg-surface-alt/60 py-24 lg:py-32">
  <div class="mx-auto max-w-[1100px] px-6 text-center lg:px-10">
    <div class="reveal mb-14">
      <span class="eyebrow text-primary">${safe(testimonials.eyebrow)}</span>
      <h2 class="mt-4 font-display text-4xl font-semibold text-ink sm:text-5xl lg:text-6xl">${safe(testimonials.title)}</h2>
    </div>
    <div class="space-y-14">
      ${testimonials.items
        .map(
          (t) => `
        <figure class="reveal">
          <blockquote class="font-display text-2xl font-medium italic leading-[1.45] text-ink sm:text-3xl lg:text-[34px]">
            "${safe(t.quote)}"
          </blockquote>
          <div class="ornament-rule mx-auto mt-7 w-16"></div>
          <figcaption class="mt-6">
            <div class="font-display text-lg font-semibold text-ink">${safe(t.author)}</div>
            <div class="mt-1 eyebrow text-muted">${safe(t.role)}</div>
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
<section id="contato" class="relative overflow-hidden bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="rounded-sm bg-ink p-10 text-surface lg:p-16">
      <div class="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <div class="reveal lg:col-span-7">
          <span class="eyebrow text-primary/80">${safe(c.ctaFinalEyebrow)}</span>
          <h2 class="mt-4 font-display text-4xl font-semibold leading-[1.05] sm:text-5xl lg:text-6xl">
            ${safe(c.ctaFinalTitle)}
          </h2>
          <p class="mt-7 max-w-xl text-[16.5px] leading-[1.7] text-surface/80">${safe(c.ctaFinalSubhead)}</p>
        </div>
        <div class="reveal lg:col-span-5">
          <ul class="space-y-5 border-l border-primary/40 pl-7">
            ${
              c.contact.email
                ? `<li><div class="eyebrow text-primary/80">E-mail</div><div class="mt-1.5 font-display text-lg">${safe(c.contact.email)}</div></li>`
                : ""
            }
            ${
              c.contact.phone
                ? `<li><div class="eyebrow text-primary/80">Telefone</div><div class="mt-1.5 font-display text-lg">${safe(c.contact.phone)}</div></li>`
                : ""
            }
            ${
              c.contact.city
                ? `<li><div class="eyebrow text-primary/80">Sede</div><div class="mt-1.5 font-display text-lg">${safe(c.contact.city)}</div></li>`
                : ""
            }
          </ul>
          <a href="mailto:${safe(c.contact.email ?? "contato@example.com")}" class="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-3.5 text-[12px] font-medium uppercase tracking-[0.16em] text-surface transition-colors hover:bg-surface hover:text-ink">
            Iniciar contato
          </a>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ======================== FOOTER ======================== -->
<footer class="border-t border-ink/15 bg-surface">
  <div class="mx-auto max-w-[1280px] px-6 py-12 lg:px-10">
    <div class="grid grid-cols-2 gap-10 sm:grid-cols-4">
      <div class="col-span-2">
        <div class="font-display text-2xl font-semibold text-ink">${safe(c.firmName)}</div>
        <p class="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">${safe(c.footerTagline)}</p>
      </div>
      <div>
        <h4 class="eyebrow text-primary">Banca</h4>
        <ul class="mt-4 space-y-2.5 text-[13px] text-ink">
          <li><a href="#sobre">História</a></li>
          <li><a href="#areas">Áreas</a></li>
          ${team ? '<li><a href="#equipe">Sócios</a></li>' : ""}
          <li><a href="#contato">Contato</a></li>
        </ul>
      </div>
      <div>
        <h4 class="eyebrow text-primary">Contato</h4>
        <ul class="mt-4 space-y-2.5 text-[13px] text-ink">
          ${c.contact.email ? `<li>${safe(c.contact.email)}</li>` : ""}
          ${c.contact.phone ? `<li>${safe(c.contact.phone)}</li>` : ""}
          ${c.contact.city ? `<li>${safe(c.contact.city)}</li>` : ""}
        </ul>
      </div>
    </div>
    <div class="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ink/15 pt-7 sm:flex-row sm:items-center">
      <div class="text-[11px] uppercase tracking-[0.22em] text-muted">© ${new Date().getFullYear()} ${safe(c.firmName)} · ${safe(c.oabNumber)}</div>
      <div class="text-[11px] uppercase tracking-[0.22em] text-muted">Powered by Better Call AI</div>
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

function highlightHeadline(headline: string, highlight: string): string {
  const safe = escapeHtml(headline)
  if (!highlight) return safe
  const safeHighlight = escapeHtml(highlight)
  return safe.replace(safeHighlight, `<span class="italic text-primary">${safeHighlight}</span>`)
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
