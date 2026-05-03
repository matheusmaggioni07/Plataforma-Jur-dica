/**
 * Edição de site por linguagem natural — modo PATCH com fallback robusto.
 *
 * POST /api/architect/ai-edit
 *   body: {
 *     html: string,
 *     instruction: string,
 *     firmName?: string,
 *     siteId?: string,      // se presente, persiste direto após editar
 *     ownerToken?: string,  // alternativa de auth para sites legados
 *   }
 *   resp: { html, usedModel, opsApplied, opsTotal, persisted } | { error }
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *  Por que PATCH e não rewrite completo?
 * ─────────────────────────────────────────────────────────────────────────────
 *  Sites do Architect chegam fácil a 28KB (~9K tokens). Pedir ao modelo para
 *  devolver o HTML inteiro reescrito requer output >9K tokens — todo modelo
 *  free trunca antes de `</html>`, fazendo a edição falhar silenciosamente.
 *
 *  Modo PATCH:
 *    - Modelo devolve JSON: { ops: [{ find: "...", replace: "..." }, ...] }
 *    - Cada op é um find/replace literal aplicado pelo SERVIDOR.
 *    - Output típico: 200-2000 tokens, mesmo para edições profundas
 *      ("trocar paleta inteira", "renomear 4 sócios").
 *    - Robusto contra modelos limitados — gpt-oss-20b já dá conta.
 *    - Cada op tem validação: find precisa existir no HTML; se não existir,
 *      ignoramos e seguimos (em vez de quebrar a edição inteira).
 *
 *  Fallback (rewrite completo):
 *    - Se o modelo devolveu zero ops aplicáveis, tentamos UMA vez no
 *      modo rewrite completo com orçamento de 12K tokens. Pode funcionar
 *      em modelos com contexto maior (Nemotron 1M, Tencent HY3 262K).
 *    - Se ainda assim truncar, retornamos 502 explicando.
 *
 *  Persistência:
 *    - Se vier `siteId` + (auth do usuário OU ownerToken válido), o endpoint
 *      salva o HTML editado em `published_sites` na MESMA request, antes de
 *      responder. O cliente recebe `persisted: true` e nem precisa esperar
 *      o auto-save dispar — a edição já está no banco.
 */

import { generateLegalText } from "@/lib/ai/openrouter"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const maxDuration = 60

const HTML_LIMIT = 1_500_000
const INSTRUCTION_MIN = 3
const INSTRUCTION_MAX = 1500
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_OPS = 40

/* ============================== Tipos PATCH ============================== */

interface PatchOp {
  find: string
  replace: string
}

interface PatchPayload {
  ops?: unknown
}

/* ============================== Helpers JSON ============================== */

function stripFences(text: string): string {
  const trimmed = text.trim()
  const fence = trimmed.match(/^```(?:json|JSON|html|HTML)?\s*\n?([\s\S]*?)\n?```\s*$/)
  return fence ? fence[1].trim() : trimmed
}

/**
 * Tenta extrair um objeto JSON do texto bruto, mesmo quando o modelo
 * adiciona prefixo/sufixo. Tolerante a fences markdown e vírgulas pendentes.
 */
function parseJsonLoose(raw: string): unknown {
  let text = stripFences(raw)
  const firstBrace = text.indexOf("{")
  const lastBrace = text.lastIndexOf("}")
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null
  }
  text = text.slice(firstBrace, lastBrace + 1)
  try {
    return JSON.parse(text)
  } catch {
    /* tenta normalizar */
  }
  const normalized = text
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/,(\s*[}\]])/g, "$1")
  try {
    return JSON.parse(normalized)
  } catch {
    return null
  }
}

function isCompleteHtmlDocument(html: string): boolean {
  if (html.length < 800) return false
  const lower = html.toLowerCase()
  return (
    lower.includes("<html") &&
    lower.includes("<body") &&
    lower.includes("</body>") &&
    lower.includes("</html>")
  )
}

/* ============================== Helpers PATCH ============================ */

/**
 * Valida e normaliza ops vindas do modelo. Filtra ops malformadas em vez
 * de rejeitar a resposta inteira — preferimos aplicar 80% das edições do
 * que travar a UX porque uma op tinha o tipo errado.
 */
function normalizeOps(input: unknown): PatchOp[] {
  if (!input) return []
  const arr = Array.isArray(input) ? input : []
  const ops: PatchOp[] = []
  for (const raw of arr) {
    if (!raw || typeof raw !== "object") continue
    const r = raw as Record<string, unknown>
    const find = typeof r.find === "string" ? r.find : null
    const replace = typeof r.replace === "string" ? r.replace : null
    if (!find || replace === null) continue
    if (find.length < 2) continue // find vazio ou 1 char é destrutivo demais
    ops.push({ find, replace })
    if (ops.length >= MAX_OPS) break
  }
  return ops
}

/**
 * Aplica as ops sequencialmente no HTML. Cada op:
 *   1. Tenta find literal exato. Se único, replace e segue.
 *   2. Se find aparece >1 vez, replace SOMENTE a primeira ocorrência
 *      (semântica conservadora — modelos costumam se referir à primeira
 *      menção quando ambíguo).
 *   3. Se find não existe, conta como op falhada (não quebra o resto).
 *
 * Retorna o HTML resultante + estatísticas para o cliente.
 */
function applyOps(
  html: string,
  ops: PatchOp[],
): { html: string; applied: number; failed: number } {
  let current = html
  let applied = 0
  let failed = 0
  for (const op of ops) {
    const idx = current.indexOf(op.find)
    if (idx === -1) {
      failed++
      console.log(
        `[v0] ai-edit op falhou — find não encontrado (${op.find.length} chars):`,
        op.find.slice(0, 80).replace(/\s+/g, " "),
      )
      continue
    }
    current =
      current.slice(0, idx) + op.replace + current.slice(idx + op.find.length)
    applied++
  }
  return { html: current, applied, failed }
}

/* ============================== Prompts =================================== */

const SYSTEM_PATCH = `Você é um editor de HTML institucional para escritórios de advocacia.

Sua tarefa: receber o HTML COMPLETO de um site + uma INSTRUÇÃO em português,
e devolver um JSON com operações de FIND/REPLACE que aplicam a edição.

FORMATO DE SAÍDA (OBRIGATÓRIO):
{
  "ops": [
    { "find": "<trecho LITERAL EXATO do HTML original>", "replace": "<novo trecho>" },
    { "find": "<outro trecho>", "replace": "<substituição>" }
  ]
}

REGRAS INVIOLÁVEIS:

1. SAÍDA = JSON puro, sem markdown, sem fences \`\`\`, sem comentários.
   Comece direto com { e termine com }.

2. Cada "find" deve ser uma cópia EXATA E LITERAL de um trecho do HTML
   atual — incluindo todos os espaços, quebras de linha, aspas e tags
   internas. NÃO simplifique, NÃO reformate, NÃO normalize espaços.

3. Cada "find" deve ser ÚNICO no HTML — escolha um trecho longo o
   suficiente (mínimo ~30 caracteres) para que apareça apenas uma vez.
   Se algo aparece em vários lugares (ex.: "Maggioni"), inclua contexto
   ao redor para garantir unicidade (ex.: a tag inteira que contém).

4. Use 4 a 30 ops, não mais. Agrupe edições relacionadas em ops únicas
   (ex.: trocar a paleta = 1 op no <style>; renomear 4 sócios = 4 ops,
   uma por bloco de sócio).

5. Para mudar CSS (cores, fontes, paleta inteira): faça find/replace
   no bloco <style> ou nas variáveis CSS. NÃO duplique tags <style>.

6. Para mudar TEXTOS (nomes, copy, depoimentos): faça find/replace no
   texto exato dentro da tag, mantendo a tag.

7. Para mudar IMAGENS: substitua o src= ou data-src= correspondente.

8. NÃO tente reescrever o HTML inteiro. NÃO devolva o HTML como
   "find" e o HTML novo como "replace". Faça mudanças cirúrgicas.

9. Se a instrução for impossível ou perigosa, devolva { "ops": [] }.

10. Idioma do site = idioma do HTML original. Não traduza.`

const SYSTEM_REWRITE = `Você é um editor sênior de HTML institucional para escritórios de advocacia.
Receba o HTML COMPLETO + uma INSTRUÇÃO em português, aplique a instrução
com precisão cirúrgica e devolva o HTML COMPLETO modificado.

REGRAS:
1. Devolva SOMENTE o HTML completo, começando em <!DOCTYPE html> ou <html.
   Sem markdown, sem fences, sem comentários antes ou depois.
2. Preserve todo o resto do HTML que não foi pedido para mudar.
3. Faça apenas o que a instrução pedir — sem "melhorias" extras.
4. Mantenha o documento autocontido e válido.
5. Se a instrução for impossível, devolva o HTML original sem alterações.`

function buildUserPromptPatch(html: string, instruction: string, firmName?: string) {
  const firmTag = firmName ? `\nEscritório: ${firmName}` : ""
  return `HTML ATUAL DO SITE:
\`\`\`html
${html}
\`\`\`
${firmTag}

INSTRUÇÃO DE EDIÇÃO (em português):
${instruction}

Devolva agora APENAS o JSON { "ops": [...] } com find/replace literais.
Sem markdown, sem explicação, apenas o objeto JSON.`
}

function buildUserPromptRewrite(html: string, instruction: string, firmName?: string) {
  const firmTag = firmName ? `\nEscritório: ${firmName}` : ""
  return `HTML ATUAL DO SITE:
\`\`\`html
${html}
\`\`\`
${firmTag}

INSTRUÇÃO DE EDIÇÃO (em português):
${instruction}

Devolva agora o HTML COMPLETO modificado. Apenas o HTML.`
}

/* ============================== Persistência ============================== */

async function getUserId(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return user?.id ?? null
  } catch {
    return null
  }
}

/**
 * Salva o novo HTML no banco. Autoriza por user_id (logado) OU ownerToken
 * (sites legados ou anônimos). Retorna true em sucesso.
 */
async function persistHtml(args: {
  siteId: string
  html: string
  ownerToken?: string
}): Promise<boolean> {
  const admin = createAdminClient()
  if (!admin) return false

  const userId = await getUserId()

  // Verifica permissão sobre o site primeiro
  let q = admin
    .from("published_sites")
    .select("id, user_id, owner_token")
    .eq("id", args.siteId)
    .maybeSingle()

  const { data: site, error: readErr } = await q
  if (readErr || !site) {
    console.log("[v0] ai-edit persist: site não encontrado", { id: args.siteId })
    return false
  }

  const isOwner =
    (userId && site.user_id === userId) ||
    (args.ownerToken && site.owner_token === args.ownerToken)

  if (!isOwner) {
    console.log("[v0] ai-edit persist: sem permissão para o site", {
      id: args.siteId,
      hasUser: !!userId,
      hasToken: !!args.ownerToken,
    })
    return false
  }

  const { error: updErr } = await admin
    .from("published_sites")
    .update({
      html: args.html,
      updated_at: new Date().toISOString(),
    })
    .eq("id", args.siteId)

  if (updErr) {
    console.log("[v0] ai-edit persist update error:", updErr.message)
    return false
  }
  return true
}

/* ============================== Handler =================================== */

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { html, instruction, firmName, siteId, ownerToken } = body as {
    html?: unknown
    instruction?: unknown
    firmName?: unknown
    siteId?: unknown
    ownerToken?: unknown
  }

  if (typeof html !== "string" || html.length < 200) {
    return Response.json(
      { error: "HTML ausente ou muito curto." },
      { status: 400 },
    )
  }
  if (html.length > HTML_LIMIT) {
    return Response.json({ error: "HTML excede 1.5 MB." }, { status: 413 })
  }
  if (
    typeof instruction !== "string" ||
    instruction.trim().length < INSTRUCTION_MIN
  ) {
    return Response.json(
      { error: "Descreva a alteração desejada." },
      { status: 400 },
    )
  }
  if (instruction.length > INSTRUCTION_MAX) {
    return Response.json(
      { error: "Instrução muito longa (máx. 1500 caracteres)." },
      { status: 400 },
    )
  }

  const trimmedInstruction = instruction.trim()
  const safeFirmName = typeof firmName === "string" ? firmName : undefined
  const safeSiteId =
    typeof siteId === "string" && UUID_RE.test(siteId) ? siteId : null
  const safeOwnerToken =
    typeof ownerToken === "string" && UUID_RE.test(ownerToken)
      ? ownerToken
      : undefined

  /* ─────────────── Tentativa 1: modo PATCH (find/replace JSON) ─────────────── */

  let editedHtml: string | null = null
  let usedModel = ""
  let opsApplied = 0
  let opsTotal = 0
  let strategy: "patch" | "rewrite" = "patch"

  try {
    const { text, usedModel: m1 } = await generateLegalText({
      system: SYSTEM_PATCH,
      prompt: buildUserPromptPatch(html, trimmedInstruction, safeFirmName),
      temperature: 0.25,
      // PATCH típico cabe em 2-3K tokens. 4K dá folga generosa para
      // "renomear toda a equipe" + "trocar paleta" sem truncar.
      maxOutputTokens: 4000,
      chain: "html",
    })

    const parsed = parseJsonLoose(text) as PatchPayload | null
    const ops = normalizeOps(parsed?.ops)
    opsTotal = ops.length

    if (ops.length > 0) {
      const result = applyOps(html, ops)
      opsApplied = result.applied
      if (result.applied > 0 && isCompleteHtmlDocument(result.html)) {
        editedHtml = result.html
        usedModel = m1
        console.log(
          "[v0] ai-edit PATCH ok —",
          `${result.applied}/${ops.length} ops aplicadas`,
          `(falhas: ${result.failed})`,
          `model: ${m1}`,
        )
      } else {
        console.log(
          "[v0] ai-edit PATCH sem ops aplicáveis —",
          `total: ${ops.length}, aplicadas: ${result.applied}, falhas: ${result.failed}`,
        )
      }
    } else {
      console.log("[v0] ai-edit PATCH não retornou ops válidas — model:", m1)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log("[v0] ai-edit PATCH falhou:", msg.slice(0, 200))
  }

  /* ─────────────── Tentativa 2: rewrite completo (fallback) ─────────────── */

  if (!editedHtml) {
    strategy = "rewrite"
    try {
      const { text, usedModel: m2 } = await generateLegalText({
        system: SYSTEM_REWRITE,
        prompt: buildUserPromptRewrite(html, trimmedInstruction, safeFirmName),
        temperature: 0.3,
        // Orçamento amplo para tentar caber HTMLs grandes. Modelos com
        // contexto de 256K-1M (Nemotron, Tencent HY3) costumam dar conta.
        maxOutputTokens: 12000,
        chain: "html",
      })

      const cleaned = stripFences(text)
      if (isCompleteHtmlDocument(cleaned) && cleaned.length <= HTML_LIMIT) {
        editedHtml = cleaned
        usedModel = m2
        console.log("[v0] ai-edit REWRITE ok — model:", m2, "len:", cleaned.length)
      } else {
        console.log(
          "[v0] ai-edit REWRITE truncado/inválido — len:",
          cleaned.length,
          "model:",
          m2,
        )
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log("[v0] ai-edit REWRITE falhou:", msg.slice(0, 200))
    }
  }

  /* ─────────────── Sem sucesso em nenhuma estratégia ─────────────── */

  if (!editedHtml) {
    return Response.json(
      {
        error:
          "Não consegui aplicar essa edição agora. Tente reformular a instrução de forma mais específica (ex.: cite o trecho exato a alterar) ou edite manualmente no painel Código.",
      },
      { status: 502 },
    )
  }

  /* ─────────────── Persistência síncrona se siteId fornecido ─────────────── */

  let persisted = false
  if (safeSiteId) {
    persisted = await persistHtml({
      siteId: safeSiteId,
      html: editedHtml,
      ownerToken: safeOwnerToken,
    })
  }

  return Response.json(
    {
      html: editedHtml,
      usedModel,
      strategy,
      opsApplied,
      opsTotal,
      persisted,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  )
}
