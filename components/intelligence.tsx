import { ShieldCheck, Lock, Gauge, Network } from "lucide-react"

const ITEMS = [
  {
    icon: ShieldCheck,
    title: "Sigilo absoluto",
    description:
      "Criptografia ponta a ponta, isolamento por escritório e zero retenção de dados em modelos de terceiros.",
  },
  {
    icon: Lock,
    title: "Conformidade jurídica",
    description:
      "Aderência à LGPD, ao Provimento 205 do CNJ e ao Código de Ética da OAB. Auditoria contínua.",
  },
  {
    icon: Gauge,
    title: "Velocidade letal",
    description:
      "Peças complexas em minutos. Pesquisa exaustiva em segundos. O tempo que falta para o seu adversário.",
  },
  {
    icon: Network,
    title: "Inteligência conectada",
    description:
      "Acesso integrado a tribunais, diários oficiais, juntas comerciais, cartórios e bases patrimoniais.",
  },
]

export function Intelligence() {
  return (
    <section
      id="inteligencia"
      className="relative scroll-mt-24 border-y border-border/60 bg-card/40 px-6 py-32"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-16 lg:grid-cols-[1fr_1.2fr] lg:gap-24">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
            Arquitetura
          </span>
          <h2 className="mt-4 text-balance font-serif text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            Construído com a{" "}
            <span className="italic text-muted-foreground">
              paranoia certa
            </span>{" "}
            para o direito.
          </h2>
          <p className="mt-6 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
            Modelos jurídicos proprietários, infraestrutura soberana em
            território nacional e um time de engenharia que entende o que
            significa um sigilo profissional violado. Aqui, a sua estratégia
            nunca sai da sua banca.
          </p>

          <div className="mt-10 flex flex-col gap-3 rounded-xl border border-border/70 bg-background/60 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Status do Terminal
              </span>
              <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Operacional
              </span>
            </div>
            <div className="hairline" />
            <dl className="grid grid-cols-3 gap-4 pt-1">
              <div>
                <dt className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                  Latência
                </dt>
                <dd className="mt-1 font-serif text-xl text-foreground">
                  42 <span className="text-xs text-muted-foreground">ms</span>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                  Precisão
                </dt>
                <dd className="mt-1 font-serif text-xl text-gold">99.4%</dd>
              </div>
              <div>
                <dt className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                  Uptime
                </dt>
                <dd className="mt-1 font-serif text-xl text-foreground">
                  99.99%
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <ul className="grid gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/70 sm:grid-cols-2">
          {ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <li
                key={item.title}
                className="group relative flex flex-col gap-4 bg-background p-8 transition-colors hover:bg-card"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-secondary/60 transition-colors group-hover:border-neon/40">
                  <Icon
                    className="h-4.5 w-4.5 text-foreground transition-colors group-hover:text-gold"
                    strokeWidth={1.4}
                  />
                </div>
                <h3 className="font-serif text-xl tracking-tight text-foreground">
                  {item.title}
                </h3>
                <p className="text-pretty text-[13px] leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
