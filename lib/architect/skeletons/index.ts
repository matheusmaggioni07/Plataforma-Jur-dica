import type { SiteContent } from "../types"
import type { TemplateId } from "../templates"
import { renderBoutiqueClassic } from "./boutique-classic"
import { renderLitigationPower } from "./litigation-power"
import { renderTechForward } from "./tech-forward"
import { renderTraditionalAuthority } from "./traditional-authority"

/**
 * Roteia o conteúdo gerado pela IA para o skeleton HTML profissional do
 * template escolhido pelo usuário. Como o HTML é renderizado no servidor a
 * partir de código real (não a partir do output do LLM), o resultado é
 * GARANTIDAMENTE estilizado e funcional.
 */
export function renderSite(templateId: TemplateId, content: SiteContent): string {
  switch (templateId) {
    case "litigation-power":
      return renderLitigationPower(content)
    case "tech-forward":
      return renderTechForward(content)
    case "traditional-authority":
      return renderTraditionalAuthority(content)
    case "boutique-classic":
    default:
      return renderBoutiqueClassic(content)
  }
}
