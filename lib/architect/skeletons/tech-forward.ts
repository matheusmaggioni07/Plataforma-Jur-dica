/**
 * Tech Forward — Off-white cirúrgico, azul elétrico, Geist mono.
 * Para bancas que combinam direito com dados, IA, startups.
 * Referência: Wilson Sonsini meets Linear.
 */
import type { SiteContent } from "../types"

const PALETTE = {
  surface: "#FAFAFB",
  surfaceAlt: "#F0F0F2",
  ink: "#0A0A0F",
  primary: "#1E3AFF",
  muted: "#5C5F6B",
  border: "#E5E5EA",
}

export function renderTechForward(c: SiteContent): string {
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
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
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
          line: '${PALETTE.border}',
        },
        fontFamily: {
          sans: ['Geist', 'sans-serif'],
          mono: ['Geist Mono', 'monospace'],
        },
      }
    }
  }
</script>
<style>
  html { scroll-behavior: smooth; }
  body { font-family: 'Geist', sans-serif; background: ${PALETTE.surface}; color: ${PALETTE.ink}; letter-spacing: -0.011em; }
  .font-mono { font-family: 'Geist Mono', monospace; }
  .eyebrow { letter-spacing: 0.18em; text-transform: uppercase; font-size: 11px; font-weight: 500; font-family: 'Geist Mono', monospace; }
  .reveal { opacity: 0; transform: translateY(18px); transition: opacity 0.8s ease, transform 0.8s ease; }
  .reveal.in { opacity: 1; transform: none; }
  .grid-bg {
    background-image:
      linear-gradient(${PALETTE.border} 1px, transparent 1px),
      linear-gradient(90deg, ${PALETTE.border} 1px, transparent 1px);
    background-size: 56px 56px;
    background-position: -1px -1px;
  }
  .glow-blue { box-shadow: 0 0 0 1px rgba(30,58,255,0.12), 0 18px 40px -12px rgba(30,58,255,0.18); }
  .area-tile { transition: border-color 0.3s ease, transform 0.3s ease, box-shadow 0.3s ease; }
  .area-tile:hover { border-color: ${PALETTE.primary}; transform: translateY(-3px); box-shadow: 0 12px 30px -10px rgba(30,58,255,0.22); }
  .ping-dot { position: relative; }
  .ping-dot::after {
    content: ""; position: absolute; inset: 0; border-radius: 9999px; background: ${PALETTE.primary};
    animation: ping 2s cubic-bezier(0,0,0.2,1) infinite; opacity: 0.7;
  }
  @keyframes ping { 75%,100% { transform: scale(2.4); opacity: 0; } }
</style>
<script type="application/ld+json">${jsonLd(c)}</script>
</head>
<body class="antialiased">

<!-- ======================== HEADER ======================== -->
<header class="sticky top-0 z-40 w-full border-b border-line bg-surface/85 backdrop-blur-md">
  <div class="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3.5 lg:px-10">
    <a href="#" class="flex items-center gap-2.5">
      <span class="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-surface font-mono text-sm">${safe(c.firmInitial)}</span>
      <span class="text-[15px] font-semibold tracking-tight">${safe(c.firmName)}</span>
    </a>
    <nav class="hidden items-center gap-8 text-[13.5px] text-muted md:flex">
      <a href="#sobre" class="transition-colors hover:text-ink">Sobre</a>
      <a href="#areas" class="transition-colors hover:text-ink">Áreas</a>
      ${team ? '<a href="#equipe" class="transition-colors hover:text-ink">Equipe</a>' : ""}
      <a href="#metricas" class="transition-colors hover:text-ink">Resultados</a>
      <a href="#contato" class="transition-colors hover:text-ink">Contato</a>
    </nav>
    <a href="#contato" class="hidden items-center gap-2 rounded-md bg-primary px-4 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90 md:inline-flex">
      ${safe(c.ctaPrimaryLabel)}
      <i data-lucide="arrow-right" class="h-3.5 w-3.5"></i>
    </a>
  </div>
</header>

<!-- ======================== HERO ======================== -->
<section class="relative overflow-hidden">
  <div class="grid-bg absolute inset-0 opacity-50"></div>
  <div class="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-surface to-transparent"></div>
  <div class="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-surface to-transparent"></div>
  <div class="relative mx-auto max-w-[1280px] px-6 pt-20 pb-24 lg:px-10 lg:pt-32 lg:pb-32">
    <div class="reveal flex flex-col items-center text-center">
      <div class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-[12px]">
        <span class="ping-dot relative flex h-1.5 w-1.5 rounded-full bg-primary"></span>
        <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">${safe(c.heroEyebrow)}</span>
      </div>
      <h1 class="mt-9 max-w-4xl text-pretty text-5xl font-semibold leading-[1.04] tracking-[-0.025em] text-ink sm:text-6xl lg:text-7xl xl:text-[88px]">
        ${highlightHeadline(c.heroHeadline, c.heroHighlight)}
      </h1>
      <p class="mt-7 max-w-2xl text-pretty text-[17px] leading-[1.6] text-muted">${safe(c.heroSubhead)}</p>
      <div class="mt-10 flex flex-wrap items-center justify-center gap-3">
        <a href="#contato" class="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-3 text-[13px] font-medium text-surface transition-colors hover:bg-primary">
          ${safe(c.ctaPrimaryLabel)}
          <i data-lucide="arrow-right" class="h-3.5 w-3.5"></i>
        </a>
        <a href="#areas" class="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-5 py-3 text-[13px] font-medium text-ink transition-colors hover:border-ink">
          ${safe(c.ctaSecondaryLabel)}
        </a>
      </div>
    </div>
    <!-- Mockup card abaixo do hero -->
    <div class="reveal mx-auto mt-16 max-w-3xl glow-blue">
      <div class="overflow-hidden rounded-xl border border-line bg-white">
        <div class="flex items-center gap-1.5 border-b border-line bg-surface-alt px-4 py-2.5">
          <span class="h-2.5 w-2.5 rounded-full bg-[#FF5F57]"></span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]"></span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#28C840]"></span>
          <span class="ml-3 font-mono text-[11px] text-muted">${safe(c.firmName.toLowerCase().replace(/\s+/g, "-"))}.com.br</span>
        </div>
        <div class="grid grid-cols-${c.stats.length || 3} divide-x divide-line">
          ${c.stats
            .map(
              (s) => `
            <div class="p-7 text-left">
              <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">// metric</span>
              <div class="mt-3 font-mono text-4xl font-semibold tracking-tight text-ink lg:text-5xl">${safe(s.value)}</div>
              <div class="mt-2 text-[13px] text-muted">${safe(s.label)}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ======================== TRUST ======================== -->
<section class="border-y border-line bg-surface-alt/40">
  <div class="mx-auto max-w-[1280px] px-6 py-7 lg:px-10">
    <div class="flex flex-col items-center gap-5 lg:flex-row lg:gap-10">
      <span class="eyebrow text-muted">Reconhecidos em</span>
      <div class="flex flex-wrap items-center justify-center gap-x-9 gap-y-2 font-mono text-[12px] uppercase tracking-[0.18em] text-ink/55">
        ${c.trustVehicles.map((v) => `<span>${safe(v)}</span>`).join("")}
      </div>
    </div>
  </div>
</section>

<!-- ======================== SOBRE ======================== -->
<section id="sobre" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-20">
      <div class="reveal lg:col-span-5">
        <span class="eyebrow text-primary">${safe(c.aboutEyebrow)}</span>
        <h2 class="mt-4 text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
          ${safe(c.aboutTitle)}
        </h2>
      </div>
      <div class="reveal space-y-6 text-[16px] leading-[1.7] text-muted lg:col-span-7">
        ${c.aboutBody.map((p) => `<p>${safe(p)}</p>`).join("")}
      </div>
    </div>
  </div>
</section>

<!-- ======================== ÁREAS ======================== -->
<section id="areas" class="relative bg-surface-alt/40 py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-12 max-w-2xl">
      <span class="eyebrow text-primary">${safe(c.areasEyebrow)}</span>
      <h2 class="mt-4 text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
        ${safe(c.areasTitle)}
      </h2>
      ${c.areasIntro ? `<p class="mt-5 text-[15px] leading-relaxed text-muted">${safe(c.areasIntro)}</p>` : ""}
    </div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${c.areas
        .map(
          (a, i) => `
        <article class="area-tile flex flex-col gap-4 rounded-xl border border-line bg-surface p-7">
          <div class="flex items-center justify-between">
            <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i data-lucide="${safe(a.icon)}" class="h-4.5 w-4.5"></i>
            </span>
            <span class="font-mono text-[11px] text-muted">${String(i + 1).padStart(2, "0")} / ${String(c.areas.length).padStart(2, "0")}</span>
          </div>
          <h3 class="text-[19px] font-semibold tracking-tight text-ink">${safe(a.title)}</h3>
          <p class="text-[14px] leading-relaxed text-muted">${safe(a.desc)}</p>
          <a href="#contato" class="mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium text-primary">
            Saber mais <i data-lucide="arrow-right" class="h-3 w-3"></i>
          </a>
        </article>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ======================== PILARES (métricas) ======================== -->
<section id="metricas" class="relative bg-ink py-24 text-surface lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-16 max-w-3xl">
      <span class="eyebrow text-primary">${safe(c.pillarsEyebrow)}</span>
      <h2 class="mt-4 text-4xl font-semibold tracking-[-0.02em] sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
        ${safe(c.pillarsTitle)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/5 lg:grid-cols-${c.pillars.length || 3}">
      ${c.pillars
        .map(
          (p) => `
        <div class="reveal flex flex-col gap-5 bg-ink p-9">
          <span class="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">${safe(p.num)}</span>
          <h3 class="text-2xl font-semibold tracking-tight">${safe(p.title)}</h3>
          <p class="text-[14.5px] leading-relaxed text-surface/70">${safe(p.desc)}</p>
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
    <div class="reveal mb-14 max-w-2xl">
      <span class="eyebrow text-primary">${safe(team.eyebrow)}</span>
      <h2 class="mt-4 text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
        ${safe(team.title)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-${Math.min(team.members.length, 4)}">
      ${team.members
        .map(
          (m) => `
        <article class="reveal group rounded-xl border border-line bg-surface-alt/40 p-5 transition-colors hover:border-primary">
          <div class="aspect-square overflow-hidden rounded-lg bg-surface-alt">
            <img src="${safe(m.photo)}" alt="${safe(m.name)}" class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
          </div>
          <h3 class="mt-4 text-[16px] font-semibold tracking-tight text-ink">${safe(m.name)}</h3>
          <span class="mt-1 block font-mono text-[11px] uppercase tracking-[0.18em] text-primary">${safe(m.role)}</span>
          <p class="mt-3 text-[13px] leading-relaxed text-muted">${safe(m.bio)}</p>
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
<section class="relative bg-surface-alt/40 py-24 lg:py-32">
  <div class="mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="reveal mb-12 max-w-2xl">
      <span class="eyebrow text-primary">${safe(testimonials.eyebrow)}</span>
      <h2 class="mt-4 text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
        ${safe(testimonials.title)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-${Math.min(testimonials.items.length, 3)}">
      ${testimonials.items
        .map(
          (t) => `
        <figure class="reveal flex flex-col gap-6 rounded-xl border border-line bg-surface p-8">
          <i data-lucide="quote" class="h-6 w-6 text-primary"></i>
          <blockquote class="flex-1 text-[16px] leading-[1.6] text-ink">"${safe(t.quote)}"</blockquote>
          <figcaption class="border-t border-line pt-5">
            <div class="text-[14px] font-semibold text-ink">${safe(t.author)}</div>
            <div class="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted">${safe(t.role)}</div>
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
<section id="contato" class="relative overflow-hidden py-24 lg:py-32">
  <div class="grid-bg absolute inset-0 opacity-40"></div>
  <div class="relative mx-auto max-w-[1280px] px-6 lg:px-10">
    <div class="rounded-2xl border border-line bg-surface p-10 lg:p-16 glow-blue">
      <div class="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <div class="reveal lg:col-span-7">
          <span class="eyebrow text-primary">${safe(c.ctaFinalEyebrow)}</span>
          <h2 class="mt-4 text-4xl font-semibold tracking-[-0.025em] text-ink sm:text-5xl lg:text-[64px] lg:leading-[1.02]">
            ${safe(c.ctaFinalTitle)}
          </h2>
          <p class="mt-6 max-w-xl text-[16px] leading-[1.65] text-muted">${safe(c.ctaFinalSubhead)}</p>
        </div>
        <div class="reveal lg:col-span-5">
          <div class="flex flex-col gap-4 rounded-xl bg-surface-alt/60 p-6">
            ${
              c.contact.email
                ? `<div class="flex items-center gap-3"><i data-lucide="mail" class="h-4 w-4 text-primary"></i><span class="font-mono text-[14px]">${safe(c.contact.email)}</span></div>`
                : ""
            }
            ${
              c.contact.phone
                ? `<div class="flex items-center gap-3"><i data-lucide="phone" class="h-4 w-4 text-primary"></i><span class="font-mono text-[14px]">${safe(c.contact.phone)}</span></div>`
                : ""
            }
            ${
              c.contact.city
                ? `<div class="flex items-center gap-3"><i data-lucide="map-pin" class="h-4 w-4 text-primary"></i><span class="font-mono text-[14px]">${safe(c.contact.city)}</span></div>`
                : ""
            }
            <a href="mailto:${safe(c.contact.email ?? "contato@example.com")}" class="mt-3 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-[13px] font-medium text-white transition-opacity hover:opacity-90">
              Iniciar conversa
              <i data-lucide="arrow-right" class="h-3.5 w-3.5"></i>
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ======================== FOOTER ======================== -->
<footer class="border-t border-line bg-surface">
  <div class="mx-auto max-w-[1280px] px-6 py-12 lg:px-10">
    <div class="flex flex-col items-start justify-between gap-8 lg:flex-row">
      <div>
        <div class="flex items-center gap-2.5">
          <span class="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-surface font-mono text-sm">${safe(c.firmInitial)}</span>
          <span class="text-[15px] font-semibold tracking-tight">${safe(c.firmName)}</span>
        </div>
        <p class="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">${safe(c.footerTagline)}</p>
      </div>
      <div class="flex flex-col items-start gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted lg:items-end">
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

function highlightHeadline(headline: string, highlight: string): string {
  const safe = escapeHtml(headline)
  if (!highlight) return safe
  const safeHighlight = escapeHtml(highlight)
  return safe.replace(safeHighlight, `<span class="text-primary">${safeHighlight}</span>`)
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
