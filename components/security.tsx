import { ShieldCheck, Lock, Globe2, FileCheck2 } from "lucide-react"
import type { LucideIcon } from "lucide-react"

/**
 * Security section — fundo escuro absoluto. Quatro selos de
 * conformidade com layout circular sutil, manchete left + descrição
 * right. Estética do bloco "Enterprise-grade security and controls"
 * do harvey.ai.
 */
const BADGES: { label: string; icon: LucideIcon; description: string }[] = [
  {
    label: "LGPD",
    icon: ShieldCheck,
    description: "Aderência total à Lei Geral de Proteção de Dados.",
  },
  {
    label: "Provimento 205",
    icon: FileCheck2,
    description:
      "Conforme o regulamento do CNJ para uso de IA generativa no Judiciário.",
  },
  {
    label: "ISO 27001",
    icon: Lock,
    description:
      "Gestão de segurança da informação em padrão internacional.",
  },
  {
    label: "Soberania BR",
    icon: Globe2,
    description:
      "Infraestrutura em território nacional. Zero retenção em modelos de terceiros.",
  },
]

export function Security() {
  return (
    <section
      id="seguranca"
      className="relative scroll-mt-24 border-y border-foreground/10 bg-foreground text-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-28 lg:px-10 lg:py-36">
        <div className="grid gap-12 md:grid-cols-2 md:gap-16">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-background/55">
              Segurança e conformidade
            </p>
            <h2 className="mt-5 font-serif text-[40px] leading-[1.05] tracking-[-0.02em] text-background sm:text-[56px] md:text-[60px]">
              Segurança e controles
              <br />
              <span className="text-background/55">
                de nível empresarial.
              </span>
            </h2>
          </div>
          <p className="self-end text-pretty text-[15px] leading-[1.6] text-background/70 md:text-[16px]">
            Specter atende aos mais altos padrões da indústria de segurança e
            conformidade. Incluímos todos os controles padrão que as equipes
            corporativas esperam: conformidade com a LGPD, criptografia de
            ponta a ponta, registros de auditoria e controle de acesso via OAB.
          </p>
        </div>

        {/* Badges row */}
        <ul className="mt-20 grid grid-cols-2 gap-y-12 sm:gap-y-16 lg:grid-cols-4">
          {BADGES.map(({ label, icon: Icon, description }) => (
            <li
              key={label}
              className="flex flex-col items-center text-center"
            >
              <span
                aria-hidden
                className="relative flex h-24 w-24 items-center justify-center"
              >
                {/* Ring estilizado */}
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full border border-background/15"
                />
                <span
                  aria-hidden
                  className="absolute inset-2 rounded-full border border-background/10"
                />
                <Icon
                  className="h-7 w-7 text-background/75"
                  strokeWidth={1.25}
                />
              </span>
              <span className="mt-6 font-serif text-[20px] tracking-[-0.01em] text-background">
                {label}
              </span>
              <span className="mt-2 max-w-[22ch] text-[13px] leading-[1.55] text-background/55">
                {description}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
