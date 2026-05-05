import "server-only"
import { Resend } from "resend"

/**
 * Cliente Resend único por processo. A SDK é leve, mas evitar
 * recriar a instância economiza alguns ms em cold start.
 */
let cached: Resend | null = null
function getResend(): Resend {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    throw new Error("[email] RESEND_API_KEY não configurada.")
  }
  cached ??= new Resend(key)
  return cached
}

/**
 * Remetente padrão. Pode ser sobrescrito via env `RESEND_FROM`
 * quando o domínio próprio for verificado em https://resend.com/domains.
 *
 * Enquanto isso, `onboarding@resend.dev` é o sender oficial de teste
 * do Resend e funciona em qualquer conta — sem essa flexibilidade,
 * o ambiente de desenvolvimento exigiria DNS antes de testar email.
 */
const DEFAULT_FROM = "Specter <onboarding@resend.dev>"
function getFrom(): string {
  return process.env.RESEND_FROM ?? DEFAULT_FROM
}

/* -------------------------------------------------------------- */
/*  Template HTML                                                  */
/* -------------------------------------------------------------- */

/**
 * Escapa entrada do usuário antes de injetar no HTML do email.
 * Email clients são permissivos, mas evitar XSS cross-account é
 * higiene básica.
 */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/**
 * Email de confirmação no padrão editorial da Specter:
 * fundo creme (#f7f2e8), tipografia serif para o título, sans
 * para o corpo, e um botão escuro como CTA. Usa table-based
 * layout (regra de ouro de email HTML compatível com Outlook).
 */
function renderConfirmationHtml(opts: {
  name: string
  confirmationUrl: string
}): string {
  const safeName = escapeHtml(opts.name || "Doutor(a)")
  // O link é um URL gerado pelo Supabase Admin — confiamos na origem,
  // mas mesmo assim escapamos por garantia em atributos HTML.
  const safeUrl = escapeHtml(opts.confirmationUrl)

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>Confirme seu acesso ao Terminal Specter</title>
  </head>
  <body style="margin:0;padding:0;background:#0b0a08;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0b0a08;">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#f7f2e8;border-radius:6px;overflow:hidden;">
            <!-- Cabeçalho -->
            <tr>
              <td style="padding:32px 40px 0 40px;">
                <p style="margin:0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#8a7d5a;font-weight:600;">
                  Specter &middot; Terminal
                </p>
                <h1 style="margin:18px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.15;color:#1a1614;font-weight:400;letter-spacing:-0.01em;">
                  Confirme o seu<br/>acesso ao Terminal.
                </h1>
              </td>
            </tr>

            <!-- Corpo -->
            <tr>
              <td style="padding:24px 40px 0 40px;">
                <p style="margin:0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:15px;line-height:1.6;color:#3a322a;">
                  Olá, ${safeName}.
                </p>
                <p style="margin:14px 0 0 0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:15px;line-height:1.6;color:#3a322a;">
                  Recebemos a sua solicitação de acesso ao Specter. Para concluir a ativação da sua conta e entrar no Terminal, confirme o seu e-mail clicando no botão abaixo.
                </p>
              </td>
            </tr>

            <!-- CTA -->
            <tr>
              <td style="padding:28px 40px 0 40px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td bgcolor="#1a1614" style="border-radius:4px;">
                      <a href="${safeUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 28px;font-family:'Helvetica Neue',Arial,sans-serif;font-size:14px;font-weight:600;letter-spacing:0.04em;color:#f7f2e8;text-decoration:none;">
                        Confirmar e-mail
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Fallback link -->
            <tr>
              <td style="padding:28px 40px 0 40px;">
                <p style="margin:0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:12px;line-height:1.6;color:#7a6f5a;">
                  Se o botão não funcionar, copie e cole este endereço no seu navegador:
                </p>
                <p style="margin:6px 0 0 0;font-family:Menlo,Consolas,monospace;font-size:11px;line-height:1.5;color:#3a322a;word-break:break-all;">
                  <a href="${safeUrl}" style="color:#3a322a;text-decoration:underline;">${safeUrl}</a>
                </p>
              </td>
            </tr>

            <!-- Aviso de segurança -->
            <tr>
              <td style="padding:32px 40px 0 40px;">
                <p style="margin:0;border-top:1px solid #e3dcc9;padding-top:20px;font-family:'Helvetica Neue',Arial,sans-serif;font-size:12px;line-height:1.6;color:#7a6f5a;">
                  Este link expira em 24 horas. Se você não solicitou esse acesso, ignore este e-mail — sua conta não será criada sem a confirmação.
                </p>
              </td>
            </tr>

            <!-- Rodapé -->
            <tr>
              <td style="padding:24px 40px 36px 40px;">
                <p style="margin:0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#8a7d5a;font-weight:600;">
                  Specter
                </p>
                <p style="margin:6px 0 0 0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:11px;line-height:1.6;color:#7a6f5a;">
                  A plataforma jurídica feita para advogados vencedores.
                </p>
              </td>
            </tr>
          </table>

          <!-- Footnote do envelope -->
          <p style="margin:18px 0 0 0;font-family:'Helvetica Neue',Arial,sans-serif;font-size:10px;letter-spacing:0.06em;color:#5a503e;">
            Você recebeu este e-mail porque solicitou acesso ao Specter Terminal.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

function renderConfirmationText(opts: {
  name: string
  confirmationUrl: string
}): string {
  const name = opts.name || "Doutor(a)"
  return `Olá, ${name}.

Recebemos a sua solicitação de acesso ao Specter Terminal.

Para confirmar o seu e-mail e ativar a sua conta, abra o link abaixo no seu navegador:

${opts.confirmationUrl}

Este link expira em 24 horas. Se você não solicitou esse acesso, ignore este e-mail — sua conta não será criada sem a confirmação.

— Specter`
}

/* -------------------------------------------------------------- */
/*  API pública                                                    */
/* -------------------------------------------------------------- */

export async function sendConfirmationEmail(opts: {
  to: string
  name: string
  confirmationUrl: string
}): Promise<void> {
  const resend = getResend()

  const { error } = await resend.emails.send({
    from: getFrom(),
    to: opts.to,
    subject: "Confirme seu acesso ao Terminal Specter",
    html: renderConfirmationHtml({
      name: opts.name,
      confirmationUrl: opts.confirmationUrl,
    }),
    text: renderConfirmationText({
      name: opts.name,
      confirmationUrl: opts.confirmationUrl,
    }),
  })

  if (error) {
    // A SDK do Resend devolve um objeto serializável com `name` e `message`.
    const message = typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message ?? "Falha ao enviar e-mail.")
      : "Falha ao enviar e-mail."
    throw new Error(`[resend] ${message}`)
  }
}
