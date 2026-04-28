/**
 * Boutique Clássico — Cream profundo, dourado calibrado, Fraunces serifada.
 * Referências: Cravath, Pinault, banca boutique de luxo silencioso.
 */
import type { SiteContent } from "../types"

const PALETTE = {
  surface: "#F5EFE3", // cream
  surfaceAlt: "#EFE7D6", // cream mais profundo
  ink: "#1A1714", // tinta nanquim
  primary: "#B8893A", // ouro velho
  muted: "#6B6258",
  contrast: "#0E0C0A",
}

export function renderBoutiqueClassic(c: SiteContent): string {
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
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400;1,9..144,500&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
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
          contrast: '${PALETTE.contrast}',
        },
        fontFamily: {
          serif: ['Fraunces', 'serif'],
          sans: ['Inter', 'sans-serif'],
        },
      }
    }
  }
</script>
<style>
  html { scroll-behavior: smooth; }
  body { font-family: 'Inter', sans-serif; background: ${PALETTE.surface}; color: ${PALETTE.ink}; }
  .font-display { font-family: 'Fraunces', serif; font-optical-sizing: auto; letter-spacing: -0.02em; }
  .eyebrow { letter-spacing: 0.32em; text-transform: uppercase; font-size: 11px; font-weight: 500; }
  .gold-rule { background: linear-gradient(90deg, transparent, ${PALETTE.primary}, transparent); }
  .reveal { opacity: 0; transform: translateY(24px); transition: opacity 1s ease, transform 1s ease; }
  .reveal.in { opacity: 1; transform: none; }
  .grain::before {
    content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.04;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%25' height='100%25' filter='url(%23n)' opacity='0.6'/></svg>");
  }
  .gold-link { position: relative; }
  .gold-link::after {
    content: ""; position: absolute; left: 0; bottom: -2px; height: 1px; width: 0;
    background: ${PALETTE.primary}; transition: width 0.4s ease;
  }
  .gold-link:hover::after { width: 100%; }
  .area-card { transition: border-color 0.4s ease, transform 0.4s ease, background 0.4s ease; }
  .area-card:hover { border-color: ${PALETTE.primary}; transform: translateY(-4px); background: ${PALETTE.surfaceAlt}; }
</style>
<script type="application/ld+json">
${jsonLd(c)}
</script>
</head>
<body class="antialiased">

<!-- ======================== HEADER ======================== -->
<header class="sticky top-0 z-40 w-full border-b border-ink/10 bg-surface/80 backdrop-blur-md">
  <div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
    <a href="#" class="flex items-baseline gap-2">
      <span class="font-display text-2xl font-medium leading-none tracking-tight text-ink">${safe(c.firmName)}</span>
      <span class="hidden text-[10px] uppercase tracking-[0.32em] text-muted sm:inline">${safe(c.firmSubtitle)}</span>
    </a>
    <nav class="hidden items-center gap-9 text-[13px] font-medium text-ink md:flex">
      <a href="#sobre" class="gold-link">Sobre</a>
      <a href="#areas" class="gold-link">Áreas</a>
      ${team ? '<a href="#equipe" class="gold-link">Equipe</a>' : ""}
      <a href="#pilares" class="gold-link">Método</a>
      <a href="#contato" class="gold-link">Contato</a>
    </nav>
    <a href="#contato" class="hidden items-center gap-2 rounded-full border border-ink bg-ink px-5 py-2.5 text-[12px] font-medium uppercase tracking-[0.16em] text-surface transition-colors hover:bg-primary hover:border-primary md:inline-flex">
      Agendar reunião
    </a>
    <button id="menu-btn" class="md:hidden" aria-label="Menu">
      <i data-lucide="menu" class="h-5 w-5 text-ink"></i>
    </button>
  </div>
</header>

<!-- ======================== HERO ======================== -->
<section class="relative grain overflow-hidden bg-surface">
  <div class="mx-auto grid min-h-[88vh] max-w-7xl grid-cols-1 gap-10 px-6 pt-16 pb-20 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:pt-24 lg:pb-28">
    <div class="reveal flex flex-col justify-center lg:col-span-7">
      <span class="eyebrow text-primary">${safe(c.heroEyebrow)}</span>
      <h1 class="mt-6 font-display text-[44px] font-light leading-[1.05] text-ink sm:text-6xl lg:text-7xl xl:text-[88px]">
        ${highlightHeadline(c.heroHeadline, c.heroHighlight)}
      </h1>
      <p class="mt-8 max-w-xl text-pretty text-[17px] leading-[1.65] text-muted">${safe(c.heroSubhead)}</p>
      <div class="mt-10 flex flex-wrap items-center gap-3">
        <a href="#contato" class="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-[13px] font-medium uppercase tracking-[0.16em] text-surface transition-colors hover:bg-primary">
          ${safe(c.ctaPrimaryLabel)}
          <i data-lucide="arrow-up-right" class="h-3.5 w-3.5"></i>
        </a>
        <a href="#areas" class="inline-flex items-center gap-2 rounded-full border border-ink/40 px-7 py-3.5 text-[13px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-surface">
          ${safe(c.ctaSecondaryLabel)}
        </a>
      </div>
    </div>
    <div class="reveal relative lg:col-span-5">
      <div class="relative aspect-[4/5] overflow-hidden rounded-sm bg-surface-alt shadow-2xl shadow-ink/20">
        <img src="https://images.unsplash.com/photo-1589994965851-a8f479c573a9?w=900&q=80&auto=format&fit=crop"
             alt="Biblioteca jurídica clássica"
             class="h-full w-full object-cover" loading="lazy" />
        <div class="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent"></div>
        <div class="absolute bottom-6 left-6 right-6 flex items-end justify-between">
          <span class="font-display text-[10px] uppercase tracking-[0.32em] text-surface">Estabelecidos</span>
          <span class="font-display text-2xl font-light text-surface">${safe(c.stats?.[0]?.value ?? "—")}</span>
        </div>
      </div>
      <div class="absolute -bottom-6 -left-6 hidden h-32 w-32 border-l-2 border-b-2 border-primary lg:block"></div>
    </div>
  </div>
</section>

<!-- ======================== TRUST STRIP ======================== -->
<section class="border-y border-ink/10 bg-surface-alt/60">
  <div class="mx-auto max-w-7xl px-6 py-7 lg:px-10">
    <div class="flex flex-col items-center gap-5 lg:flex-row lg:gap-10">
      <span class="eyebrow shrink-0 text-muted">Mencionados em</span>
      <div class="flex flex-wrap items-center justify-center gap-x-9 gap-y-3 text-[12px] font-medium uppercase tracking-[0.22em] text-ink/55">
        ${c.trustVehicles.map((v) => `<span>${safe(v)}</span>`).join("")}
      </div>
    </div>
  </div>
</section>

<!-- ======================== SOBRE ======================== -->
<section id="sobre" class="relative bg-surface py-24 lg:py-32">
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
      <div class="reveal lg:col-span-7">
        <span class="eyebrow text-primary">${safe(c.aboutEyebrow)}</span>
        <h2 class="mt-5 font-display text-4xl font-light leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
          ${safe(c.aboutTitle)}
        </h2>
        <div class="mt-8 space-y-6 text-[16.5px] leading-[1.75] text-muted">
          ${c.aboutBody.map((p) => `<p>${safe(p)}</p>`).join("")}
        </div>
      </div>
      <div class="reveal lg:col-span-5 lg:pl-6">
        <div class="space-y-10 border-l-2 border-primary/40 pl-8">
          ${c.stats
            .map(
              (s) => `
            <div>
              <div class="font-display text-5xl font-light text-ink lg:text-6xl">${safe(s.value)}</div>
              <div class="mt-2 eyebrow text-muted">${safe(s.label)}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ======================== ÁREAS ======================== -->
<section id="areas" class="relative bg-surface-alt/40 py-24 lg:py-32">
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="reveal mb-14 flex flex-col gap-4 lg:mb-20 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <span class="eyebrow text-primary">${safe(c.areasEyebrow)}</span>
        <h2 class="mt-4 max-w-2xl font-display text-4xl font-light leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
          ${safe(c.areasTitle)}
        </h2>
      </div>
      ${c.areasIntro ? `<p class="max-w-md text-[15px] leading-relaxed text-muted">${safe(c.areasIntro)}</p>` : ""}
    </div>
    <div class="grid grid-cols-1 gap-px overflow-hidden rounded-sm border border-ink/10 bg-ink/10 sm:grid-cols-2 lg:grid-cols-3">
      ${c.areas
        .map(
          (a) => `
        <article class="area-card flex flex-col gap-5 bg-surface p-8 lg:p-10">
          <div class="flex items-center justify-between">
            <span class="flex h-12 w-12 items-center justify-center rounded-full border border-primary/40 bg-primary/5 text-primary">
              <i data-lucide="${safe(a.icon)}" class="h-5 w-5"></i>
            </span>
            <span class="font-display text-xs italic text-muted">— área</span>
          </div>
          <h3 class="font-display text-2xl font-medium text-ink">${safe(a.title)}</h3>
          <p class="text-[14.5px] leading-relaxed text-muted">${safe(a.desc)}</p>
          <a href="#contato" class="mt-auto eyebrow inline-flex items-center gap-2 text-primary">
            Saber mais <i data-lucide="arrow-right" class="h-3 w-3"></i>
          </a>
        </article>
      `,
        )
        .join("")}
    </div>
  </div>
</section>

<!-- ======================== PILARES ======================== -->
<section id="pilares" class="relative overflow-hidden bg-ink py-24 text-surface lg:py-32">
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="reveal mb-14 max-w-3xl">
      <span class="eyebrow text-primary">${safe(c.pillarsEyebrow)}</span>
      <h2 class="mt-4 font-display text-4xl font-light leading-[1.1] sm:text-5xl lg:text-6xl">
        ${safe(c.pillarsTitle)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:gap-12">
      ${c.pillars
        .map(
          (p) => `
        <div class="reveal flex flex-col border-t border-primary/40 pt-8">
          <span class="font-display text-6xl font-light italic text-primary lg:text-7xl">${safe(p.num)}</span>
          <h3 class="mt-6 font-display text-2xl font-medium">${safe(p.title)}</h3>
          <p class="mt-4 text-[15px] leading-relaxed text-surface/70">${safe(p.desc)}</p>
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
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="reveal mb-16 max-w-3xl">
      <span class="eyebrow text-primary">${safe(team.eyebrow)}</span>
      <h2 class="mt-4 font-display text-4xl font-light leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
        ${safe(team.title)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-${Math.min(team.members.length, 4)} lg:gap-12">
      ${team.members
        .map(
          (m) => `
        <article class="reveal flex flex-col">
          <div class="aspect-[3/4] overflow-hidden rounded-sm bg-surface-alt">
            <img src="${safe(m.photo)}" alt="${safe(m.name)}" class="h-full w-full object-cover grayscale transition-all duration-700 hover:grayscale-0" loading="lazy" />
          </div>
          <h3 class="mt-5 font-display text-xl font-medium text-ink">${safe(m.name)}</h3>
          <span class="mt-1 eyebrow text-primary">${safe(m.role)}</span>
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
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="reveal mb-16 max-w-3xl">
      <span class="eyebrow text-primary">${safe(testimonials.eyebrow)}</span>
      <h2 class="mt-4 font-display text-4xl font-light leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
        ${safe(testimonials.title)}
      </h2>
    </div>
    <div class="grid grid-cols-1 gap-px overflow-hidden border border-ink/10 bg-ink/10 lg:grid-cols-${Math.min(testimonials.items.length, 3)}">
      ${testimonials.items
        .map(
          (t) => `
        <figure class="reveal flex flex-col gap-7 bg-surface p-9 lg:p-12">
          <i data-lucide="quote" class="h-7 w-7 text-primary"></i>
          <blockquote class="flex-1 font-display text-[20px] font-light italic leading-[1.5] text-ink lg:text-[22px]">
            ${safe(t.quote)}
          </blockquote>
          <figcaption class="flex flex-col gap-1 border-t border-ink/10 pt-5">
            <span class="font-display text-base font-medium text-ink">${safe(t.author)}</span>
            <span class="eyebrow text-muted">${safe(t.role)}</span>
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
<section id="contato" class="relative overflow-hidden bg-ink py-24 text-surface lg:py-32">
  <div class="mx-auto max-w-7xl px-6 lg:px-10">
    <div class="grid grid-cols-1 gap-16 lg:grid-cols-12 lg:gap-20">
      <div class="reveal lg:col-span-7">
        <span class="eyebrow text-primary">${safe(c.ctaFinalEyebrow)}</span>
        <h2 class="mt-5 font-display text-5xl font-light leading-[1.05] sm:text-6xl lg:text-7xl">
          ${safe(c.ctaFinalTitle)}
        </h2>
        <p class="mt-7 max-w-xl text-pretty text-[17px] leading-[1.7] text-surface/70">${safe(c.ctaFinalSubhead)}</p>
        <div class="mt-10 grid grid-cols-1 gap-6 border-t border-surface/15 pt-10 sm:grid-cols-3">
          ${
            c.contact.email
              ? `<div><div class="eyebrow text-primary">E-mail</div><div class="mt-2 font-display text-base">${safe(c.contact.email)}</div></div>`
              : ""
          }
          ${
            c.contact.phone
              ? `<div><div class="eyebrow text-primary">Telefone</div><div class="mt-2 font-display text-base">${safe(c.contact.phone)}</div></div>`
              : ""
          }
          ${
            c.contact.city
              ? `<div><div class="eyebrow text-primary">Sede</div><div class="mt-2 font-display text-base">${safe(c.contact.city)}</div></div>`
              : ""
          }
        </div>
      </div>
      <form class="reveal flex flex-col gap-4 rounded-sm border border-surface/15 bg-surface/5 p-8 lg:col-span-5" onsubmit="event.preventDefault(); alert('Em produção, conecte ao seu CRM.');">
        <label class="flex flex-col gap-2">
          <span class="eyebrow text-surface/60">Nome</span>
          <input type="text" required class="h-11 rounded-sm border border-surface/20 bg-transparent px-3 text-sm text-surface outline-none transition-colors focus:border-primary"/>
        </label>
        <label class="flex flex-col gap-2">
          <span class="eyebrow text-surface/60">E-mail corporativo</span>
          <input type="email" required class="h-11 rounded-sm border border-surface/20 bg-transparent px-3 text-sm text-surface outline-none transition-colors focus:border-primary"/>
        </label>
        <label class="flex flex-col gap-2">
          <span class="eyebrow text-surface/60">Mensagem</span>
          <textarea rows="4" class="rounded-sm border border-surface/20 bg-transparent p-3 text-sm text-surface outline-none transition-colors focus:border-primary"></textarea>
        </label>
        <button type="submit" class="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-[12px] font-medium uppercase tracking-[0.18em] text-ink transition-colors hover:bg-surface">
          Enviar mensagem <i data-lucide="arrow-up-right" class="h-3.5 w-3.5"></i>
        </button>
      </form>
    </div>
  </div>
</section>

<!-- ======================== FOOTER ======================== -->
<footer class="border-t border-ink/10 bg-surface">
  <div class="mx-auto max-w-7xl px-6 py-14 lg:px-10">
    <div class="grid grid-cols-2 gap-10 sm:grid-cols-4">
      <div class="col-span-2">
        <span class="font-display text-2xl font-medium text-ink">${safe(c.firmName)}</span>
        <p class="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">${safe(c.footerTagline)}</p>
      </div>
      <div>
        <h4 class="eyebrow text-primary">Banca</h4>
        <ul class="mt-4 space-y-3 text-[13px] text-ink">
          <li><a href="#sobre" class="gold-link">Sobre</a></li>
          <li><a href="#areas" class="gold-link">Áreas</a></li>
          ${team ? '<li><a href="#equipe" class="gold-link">Equipe</a></li>' : ""}
          <li><a href="#contato" class="gold-link">Contato</a></li>
        </ul>
      </div>
      <div>
        <h4 class="eyebrow text-primary">Contato</h4>
        <ul class="mt-4 space-y-3 text-[13px] text-ink">
          ${c.contact.email ? `<li>${safe(c.contact.email)}</li>` : ""}
          ${c.contact.phone ? `<li>${safe(c.contact.phone)}</li>` : ""}
          ${c.contact.city ? `<li>${safe(c.contact.city)}</li>` : ""}
        </ul>
      </div>
    </div>
    <div class="mt-12 flex flex-col items-start justify-between gap-3 border-t border-ink/10 pt-7 sm:flex-row sm:items-center">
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

/** Aplica destaque (italic + cor) à palavra-chave dentro do headline. */
function highlightHeadline(headline: string, highlight: string): string {
  const safe = escapeHtml(headline)
  if (!highlight) return safe
  const safeHighlight = escapeHtml(highlight)
  return safe.replace(
    safeHighlight,
    `<span class="italic font-light text-primary">${safeHighlight}</span>`,
  )
}

function jsonLd(c: SiteContent): string {
  const entity = {
    "@context": "https://schema.org",
    "@type": "LegalService",
    name: c.firmName,
    description: c.metaDescription,
    areaServed: c.contact.city ?? "Brasil",
    url: "https://www.example.com",
    telephone: c.contact.phone,
    email: c.contact.email,
    address: c.contact.address
      ? {
          "@type": "PostalAddress",
          streetAddress: c.contact.address,
          addressLocality: c.contact.city,
        }
      : undefined,
  }
  return JSON.stringify(entity, null, 2)
}
