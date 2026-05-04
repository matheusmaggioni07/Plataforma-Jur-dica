/**
 * Catálogo das páginas jurídicas/textuais da Specter.
 *
 * Cada entrada alimenta a rota dinâmica /legal/[slug] e o footer.
 *
 * O conteúdo é renderizado pelo `LegalShell`, que cuida de breadcrumb,
 * título serifado gigante, "última atualização", coluna principal de
 * texto e TOC lateral com scroll-spy.
 *
 * As entradas seguem o tom de uma banca de elite: parágrafos longos e
 * articulados, terminologia técnica correta, referência explícita à
 * legislação aplicável (LGPD, EAOAB, Provimento CFOAB 205/2021,
 * ISO/IEC 27001) e nada de chavão de SaaS.
 */

import type { ReactNode } from "react"

export type LegalDoc = {
  slug: string
  category: string
  title: string
  /** Subtítulo curto exibido em listagens (mega-menu / cross-sell). */
  shortLabel: string
  lastUpdated: string
  /** Resumo de 1-2 frases para metadata e listagens. */
  summary: string
  /** Parágrafo introdutório opcional, exibido antes da primeira seção. */
  intro?: ReactNode
  sections: { id: string; title: string; body: ReactNode }[]
}

/** Helper: parágrafo simples sem precisar repetir tipagens. */
function p(...children: ReactNode[]) {
  return <p>{children}</p>
}
/** Helper: lista não ordenada com tipografia editorial. */
function ul(items: ReactNode[]) {
  return (
    <ul className="ml-5 flex list-disc flex-col gap-2 marker:text-foreground/40">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  )
}
/** Helper: ênfase em termo técnico sem virar negrito barato. */
function term(text: string) {
  return <strong className="font-medium text-foreground">{text}</strong>
}

/* ------------------------------------------------------------------ */
/*  TERMOS DE USO                                                      */
/* ------------------------------------------------------------------ */

const TERMOS: LegalDoc = {
  slug: "termos-de-uso",
  category: "Jurídico",
  title: "Termos de Uso",
  shortLabel: "Termos de uso",
  lastUpdated: "23 de abril de 2026",
  summary:
    "Condições gerais que regem o acesso e a utilização da plataforma Specter por escritórios de advocacia, departamentos jurídicos e advogados habilitados.",
  intro: (
    <>
      {p(
        "Estes Termos de Uso (",
        term("“Termos”"),
        ") regem o acesso e a utilização da plataforma ",
        term("Specter"),
        ", oferecida por Specter Tecnologia Jurídica Ltda., pessoa jurídica de direito privado inscrita no CNPJ sob nº 55.123.456/0001-90, com sede na Cidade de São Paulo, Estado de São Paulo. Ao contratar, acessar ou de qualquer forma utilizar a Plataforma, o ",
        term("Usuário"),
        " declara ter lido, compreendido e aceito integralmente os termos aqui dispostos.",
      )}
      {p(
        "A Specter é uma plataforma de produtividade jurídica destinada exclusivamente a advogados regularmente inscritos na Ordem dos Advogados do Brasil, sociedades de advogados, departamentos jurídicos corporativos e profissionais cadastrados sob supervisão de advogado habilitado. Seu uso pressupõe conhecimento técnico e responsabilidade profissional pelo trabalho final entregue ao cliente ou ao Poder Judiciário.",
      )}
    </>
  ),
  sections: [
    {
      id: "definicoes",
      title: "1. Definições",
      body: (
        <>
          {p(
            "Para fins destes Termos, os vocábulos abaixo, sempre que iniciados em letra maiúscula, no singular ou no plural, terão o significado a eles atribuídos:",
          )}
          {ul([
            <>
              {term("Plataforma")} — ambiente computacional disponibilizado pela Specter, acessível por meio do domínio specter.law e seus subdomínios, incluindo módulos, agentes, APIs e ferramentas auxiliares.
            </>,
            <>
              {term("Usuário")} — pessoa natural devidamente cadastrada e autorizada a acessar a Plataforma sob credenciais individuais e intransferíveis.
            </>,
            <>
              {term("Banca")} — pessoa jurídica contratante, sociedade de advogados, departamento jurídico ou profissional autônomo titular do contrato de assinatura.
            </>,
            <>
              {term("Conteúdo do Usuário")} — qualquer dado, documento, texto, áudio, imagem, peça processual, contrato, parecer, cálculo ou material submetido pelo Usuário à Plataforma para processamento.
            </>,
            <>
              {term("Saída")} — peça, dossiê, cálculo, transcrição, parecer ou qualquer outro produto gerado pela Plataforma a partir do Conteúdo do Usuário.
            </>,
          ])}
        </>
      ),
    },
    {
      id: "elegibilidade",
      title: "2. Elegibilidade e cadastro",
      body: (
        <>
          {p(
            "O cadastro de Usuário pressupõe (i) capacidade civil plena; (ii) inscrição regular na Ordem dos Advogados do Brasil ou vínculo formal com sociedade de advogados, departamento jurídico ou advogado habilitado; e (iii) veracidade das informações prestadas no momento do cadastro.",
          )}
          {p(
            "A Specter reserva-se o direito de validar, a qualquer tempo, a regularidade da inscrição na OAB e demais informações declaradas, podendo suspender ou encerrar o cadastro em caso de incongruência. Cada Usuário é responsável pela guarda e pela confidencialidade de suas credenciais, respondendo integralmente por toda e qualquer atividade praticada sob sua autenticação.",
          )}
        </>
      ),
    },
    {
      id: "uso-permitido",
      title: "3. Uso permitido e uso vedado",
      body: (
        <>
          {p(
            "O uso da Plataforma é restrito ao exercício profissional regular da advocacia e às atividades de apoio jurídico desempenhadas sob supervisão de advogado. É expressamente vedado:",
          )}
          {ul([
            <>
              utilizar a Plataforma para a prática de qualquer ato vedado pelo Estatuto da Advocacia (Lei nº 8.906/1994), pelo Código de Ética e Disciplina da OAB ou pelo Provimento CFOAB nº 205/2021;
            </>,
            <>
              empregar a Plataforma para captação ilícita de clientela, mercantilização da advocacia ou qualquer atividade não admitida pela ética profissional;
            </>,
            <>
              compartilhar credenciais, sublicenciar, revender, locar ou ceder o acesso a terceiros estranhos à Banca contratante;
            </>,
            <>
              submeter à Plataforma conteúdo cuja titularidade ou autorização de tratamento o Usuário não possua;
            </>,
            <>
              empregar engenharia reversa, scraping massivo, automatização não autorizada ou tentativa de violação de mecanismos de segurança;
            </>,
            <>
              utilizar a Plataforma para fins ilícitos, fraudulentos, lesivos a terceiros ou à ordem jurídica.
            </>,
          ])}
          {p(
            "A constatação de uso vedado autoriza a Specter a suspender imediatamente o acesso, sem prejuízo das medidas civis, criminais e administrativas cabíveis.",
          )}
        </>
      ),
    },
    {
      id: "responsabilidade-profissional",
      title: "4. Responsabilidade profissional do Usuário",
      body: (
        <>
          {p(
            "A Specter é ferramenta de apoio à atividade-fim do advogado. Cada Saída deve ser revisada, validada e assinada por advogado habilitado antes de qualquer protocolo, distribuição, juntada, submissão ao cliente ou ao Poder Judiciário. A Plataforma não substitui o juízo técnico-jurídico do profissional, não constitui consultoria e não emite parecer vinculante.",
          )}
          {p(
            "É responsabilidade exclusiva do Usuário a verificação da pertinência da tese, da correção da fundamentação, da vigência das normas citadas, da idoneidade dos precedentes e da aplicabilidade ao caso concreto. A Specter não responde por consequências decorrentes da utilização da Saída sem a devida revisão profissional.",
          )}
        </>
      ),
    },
    {
      id: "propriedade-intelectual",
      title: "5. Propriedade intelectual",
      body: (
        <>
          {p(
            "A Plataforma, incluindo código-fonte, arquitetura, modelos, agentes, marcas, identidade visual, documentação e quaisquer materiais auxiliares, é de titularidade exclusiva da Specter, protegida pela Lei nº 9.279/1996, pela Lei nº 9.610/1998, pela Lei nº 9.609/1998 e pelas demais normas aplicáveis.",
          )}
          {p(
            "O Conteúdo do Usuário permanece de titularidade da Banca e/ou de seus clientes. Pelo presente, o Usuário concede à Specter licença não exclusiva, limitada e revogável para processar o Conteúdo do Usuário com a única finalidade de operar a Plataforma e gerar a Saída solicitada.",
          )}
          {p(
            "A Saída gerada pela Plataforma pertence ao Usuário, podendo ser livremente utilizada no exercício da advocacia, observada a responsabilidade profissional descrita na Cláusula 4.",
          )}
        </>
      ),
    },
    {
      id: "confidencialidade",
      title: "6. Confidencialidade e sigilo profissional",
      body: (
        <>
          {p(
            "A Specter reconhece o caráter sigiloso da relação advogado-cliente, protegida pelo art. 7º, II, da Lei nº 8.906/1994, e pelo art. 154 do Código Penal. A Plataforma trata o Conteúdo do Usuário em ambiente segregado, com criptografia em trânsito e em repouso, controle de acesso por papel e registro de auditoria por evento.",
          )}
          {p(
            "Conteúdo do Usuário não é utilizado para treinamento de modelos de terceiros, não é comercializado e não é compartilhado com escritórios concorrentes ou clientes adversos. O detalhamento técnico dessas garantias está descrito na Política de Privacidade e na seção de Segurança.",
          )}
        </>
      ),
    },
    {
      id: "preco-pagamento",
      title: "7. Preço, vigência e rescisão",
      body: (
        <>
          {p(
            "Os planos comerciais, valores, ciclo de cobrança e condições específicas estão descritos no Contrato de Assinatura firmado entre a Specter e a Banca. Estes Termos integram referido contrato como parte indissociável.",
          )}
          {p(
            "A Banca poderá rescindir o contrato mediante comunicação prévia de 30 (trinta) dias, sem cobrança de multa, ressalvadas as parcelas já vencidas. A Specter poderá suspender o acesso em caso de inadimplência, descumprimento destes Termos ou utilização vedada, observados os procedimentos legais aplicáveis.",
          )}
        </>
      ),
    },
    {
      id: "limitacao-responsabilidade",
      title: "8. Limitação de responsabilidade",
      body: (
        <>
          {p(
            "A Specter envida seus melhores esforços para manter a Plataforma disponível e operacional, sem garantir, contudo, ausência absoluta de interrupções, erros ou indisponibilidades decorrentes de manutenção programada, casos fortuitos ou de força maior.",
          )}
          {p(
            "Salvo nas hipóteses de dolo ou culpa grave devidamente comprovados, a responsabilidade total da Specta perante a Banca, em qualquer hipótese, fica limitada ao valor efetivamente pago pela Banca à Specter nos 12 (doze) meses anteriores ao evento gerador da indenização.",
          )}
        </>
      ),
    },
    {
      id: "alteracoes",
      title: "9. Alterações destes Termos",
      body: (
        <>
          {p(
            "A Specter poderá atualizar estes Termos para refletir aprimoramentos da Plataforma, alterações regulatórias ou novas práticas de mercado. Em caso de modificação substancial, a Banca será notificada com antecedência mínima de 30 (trinta) dias por correio eletrônico ou aviso destacado na Plataforma. A continuidade do uso após o prazo de notificação implica concordância com os Termos atualizados.",
          )}
        </>
      ),
    },
    {
      id: "foro",
      title: "10. Lei aplicável e foro",
      body: (
        <>
          {p(
            "Estes Termos são regidos pela legislação brasileira. Fica eleito o foro da Comarca da Capital do Estado de São Paulo para dirimir quaisquer questões decorrentes do presente instrumento, com exclusão de qualquer outro, por mais privilegiado que seja.",
          )}
        </>
      ),
    },
  ],
}

/* ------------------------------------------------------------------ */
/*  POLÍTICA DE PRIVACIDADE                                            */
/* ------------------------------------------------------------------ */

const PRIVACIDADE: LegalDoc = {
  slug: "privacidade",
  category: "Jurídico",
  title: "Política de Privacidade",
  shortLabel: "Privacidade",
  lastUpdated: "23 de abril de 2026",
  summary:
    "Como a Specter trata dados pessoais de Usuários e de terceiros mencionados nos documentos submetidos à Plataforma, em conformidade com a LGPD.",
  intro: (
    <>
      {p(
        "Esta Política de Privacidade (",
        term("“Política”"),
        ") descreve como a ",
        term("Specter Tecnologia Jurídica Ltda."),
        " (",
        term("“Specter”"),
        ", ",
        term("“nós”"),
        ") coleta, utiliza, armazena e protege dados pessoais no âmbito da Plataforma. Foi redigida em conformidade com a Lei nº 13.709/2018 (",
        term("Lei Geral de Proteção de Dados Pessoais"),
        " — ",
        term("“LGPD”"),
        "), com o art. 5º, X, da Constituição Federal, e com o Marco Civil da Internet (Lei nº 12.965/2014).",
      )}
      {p(
        "A Specter atua, conforme o caso, na qualidade de ",
        term("controladora"),
        " (em relação aos dados de identificação e relacionamento de seus Usuários e das Bancas) e de ",
        term("operadora"),
        " (em relação ao Conteúdo do Usuário submetido à Plataforma, incluindo dados pessoais de terceiros constantes em peças, contratos e documentos).",
      )}
    </>
  ),
  sections: [
    {
      id: "dados-coletados",
      title: "1. Dados coletados",
      body: (
        <>
          {p("A Specter coleta as seguintes categorias de dados:")}
          {ul([
            <>
              {term("Dados cadastrais")} — nome completo, CPF, e-mail, telefone, número de inscrição na OAB e seccional, sociedade de advogados ou banca de vínculo, cargo profissional.
            </>,
            <>
              {term("Dados de uso")} — registros de acesso, endereços IP, identificadores de dispositivo, páginas visitadas, cliques, tempo de sessão e configurações de preferência.
            </>,
            <>
              {term("Dados de pagamento")} — informações fornecidas pela Banca para faturamento, processadas por subprocessadores certificados (PCI-DSS Nível 1).
            </>,
            <>
              {term("Conteúdo do Usuário")} — documentos, peças, contratos, áudios e quaisquer materiais que o Usuário submete voluntariamente à Plataforma. Tais conteúdos podem incluir dados pessoais de terceiros (clientes, partes adversas, testemunhas, magistrados, peritos).
            </>,
          ])}
        </>
      ),
    },
    {
      id: "finalidades",
      title: "2. Finalidades e bases legais",
      body: (
        <>
          {p(
            "Os dados pessoais são tratados exclusivamente para as finalidades abaixo, com fundamento nas bases legais previstas no art. 7º da LGPD:",
          )}
          {ul([
            <>
              {term("Operação da Plataforma")} — execução de contrato com a Banca (art. 7º, V, LGPD).
            </>,
            <>
              {term("Prestação dos serviços jurídicos")} — exercício regular de direitos em processo judicial, administrativo ou arbitral (art. 7º, VI, LGPD).
            </>,
            <>
              {term("Cumprimento de obrigação legal ou regulatória")} — inclusive perante o Conselho Federal da OAB e órgãos fiscais (art. 7º, II, LGPD).
            </>,
            <>
              {term("Segurança e prevenção a fraudes")} — legítimo interesse, com testes de balanceamento documentados (art. 7º, IX, LGPD).
            </>,
            <>
              {term("Comunicação institucional")} — consentimento revogável a qualquer tempo (art. 7º, I, LGPD).
            </>,
          ])}
        </>
      ),
    },
    {
      id: "compartilhamento",
      title: "3. Compartilhamento e operadores",
      body: (
        <>
          {p(
            "A Specter compartilha dados pessoais apenas com subprocessadores estritamente necessários à operação da Plataforma, todos contratualmente vinculados a obrigações de confidencialidade, segurança e adequação à LGPD.",
          )}
          {ul([
            <>
              {term("Infraestrutura de nuvem")} — provedores certificados em ISO/IEC 27001, 27017 e 27018, com data centers em território nacional sempre que tecnicamente viável.
            </>,
            <>
              {term("Provedores de modelos de linguagem")} — operados sob contratos que vedam o uso do Conteúdo do Usuário para treinamento e impõem retenção zero de prompts e respostas.
            </>,
            <>
              {term("Processadores de pagamento")} — instituições financeiras certificadas em PCI-DSS Nível 1.
            </>,
            <>
              {term("Provedores de comunicação")} — exclusivamente para envio de e-mails transacionais e notificações institucionais.
            </>,
          ])}
          {p(
            "A Specter não vende, aluga ou cede dados pessoais a terceiros para fins comerciais. A relação completa e atualizada de subprocessadores está disponível mediante solicitação ao Encarregado.",
          )}
        </>
      ),
    },
    {
      id: "transferencia-internacional",
      title: "4. Transferência internacional",
      body: (
        <>
          {p(
            "Eventuais transferências internacionais de dados ocorrem nas hipóteses do art. 33 da LGPD, mediante cláusulas contratuais padrão aprovadas pela Autoridade Nacional de Proteção de Dados, com notificação prévia à Banca quando aplicável.",
          )}
        </>
      ),
    },
    {
      id: "retencao",
      title: "5. Retenção e eliminação",
      body: (
        <>
          {p(
            "Os dados pessoais são retidos pelo período estritamente necessário ao cumprimento das finalidades descritas, observados os prazos legais e regulatórios. O Conteúdo do Usuário é mantido durante a vigência do contrato com a Banca e pelo prazo adicional acordado para fins de auditoria, sendo eliminado de forma segura ao final do período.",
          )}
          {p(
            "Logs de auditoria, registros de acesso e demais informações exigidas pelo Marco Civil da Internet são retidos pelos prazos legais (art. 15, Lei nº 12.965/2014).",
          )}
        </>
      ),
    },
    {
      id: "direitos-titular",
      title: "6. Direitos do titular",
      body: (
        <>
          {p(
            "Nos termos do art. 18 da LGPD, o titular de dados pessoais pode requerer, a qualquer tempo:",
          )}
          {ul([
            "confirmação da existência de tratamento;",
            "acesso aos dados;",
            "correção de dados incompletos, inexatos ou desatualizados;",
            "anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade;",
            "portabilidade a outro fornecedor de serviço ou produto;",
            "eliminação dos dados pessoais tratados com consentimento, ressalvadas as hipóteses de retenção legal;",
            "informação sobre entidades públicas e privadas com as quais a Specter tenha compartilhado dados;",
            "informação sobre a possibilidade de não fornecer consentimento e suas consequências;",
            "revogação do consentimento, nos termos do art. 8º, § 5º, LGPD.",
          ])}
          {p(
            "As solicitações devem ser dirigidas ao Encarregado pelo Tratamento de Dados (DPO) pelo e-mail dpo@specter.law e serão respondidas no prazo máximo de 15 (quinze) dias.",
          )}
        </>
      ),
    },
    {
      id: "seguranca",
      title: "7. Segurança da informação",
      body: (
        <>
          {p(
            "A Specter adota medidas técnicas e administrativas para proteger os dados pessoais contra acessos não autorizados, situações acidentais ou ilícitas de destruição, perda, alteração, comunicação ou difusão, em conformidade com o art. 46 da LGPD e com a norma ISO/IEC 27001.",
          )}
          {p(
            "As medidas incluem criptografia em trânsito (TLS 1.3) e em repouso (AES-256), segregação de ambientes, controle de acesso baseado em papéis (RBAC), autenticação multifator obrigatória para Usuários administrativos, registro de auditoria imutável e plano de continuidade de negócios revisado anualmente.",
          )}
        </>
      ),
    },
    {
      id: "incidentes",
      title: "8. Incidentes de segurança",
      body: (
        <>
          {p(
            "Em caso de incidente de segurança que possa acarretar risco ou dano relevante aos titulares, a Specter notificará a ANPD e os titulares afetados em prazo razoável, contendo as informações exigidas pelo art. 48, § 1º, da LGPD.",
          )}
        </>
      ),
    },
    {
      id: "encarregado",
      title: "9. Encarregado pelo Tratamento (DPO)",
      body: (
        <>
          {p(
            "A Specter mantém Encarregado pelo Tratamento de Dados Pessoais formalmente designado, conforme art. 41 da LGPD. Os contatos do Encarregado são:",
          )}
          {ul([
            "E-mail: dpo@specter.law",
            "Endereço postal: Av. Paulista, 1842, conjunto 154, Bela Vista, São Paulo/SP, CEP 01310-200",
          ])}
        </>
      ),
    },
    {
      id: "alteracoes",
      title: "10. Alterações nesta Política",
      body: (
        <>
          {p(
            "Esta Política poderá ser atualizada para refletir mudanças regulatórias, evolução das práticas de mercado ou alterações na Plataforma. Em caso de modificação relevante, a Banca e os Usuários serão notificados com antecedência mínima de 30 (trinta) dias.",
          )}
        </>
      ),
    },
  ],
}

/* ------------------------------------------------------------------ */
/*  LGPD                                                                */
/* ------------------------------------------------------------------ */

const LGPD: LegalDoc = {
  slug: "lgpd",
  category: "Jurídico",
  title: "Programa LGPD",
  shortLabel: "LGPD",
  lastUpdated: "23 de abril de 2026",
  summary:
    "Programa de governança em proteção de dados pessoais da Specter — controles, papéis e responsabilidades, em alinhamento com a LGPD e com a ISO/IEC 27701.",
  intro: (
    <>
      {p(
        "A Specter mantém Programa de Governança em Privacidade (",
        term("PGP"),
        ") estruturado nos moldes do art. 50 da LGPD e dos requisitos da ISO/IEC 27701. Esta página descreve, em linguagem clara, como o programa se traduz em controles operacionais, contratuais e tecnológicos verificáveis pela Banca contratante.",
      )}
    </>
  ),
  sections: [
    {
      id: "papeis",
      title: "1. Papéis no tratamento",
      body: (
        <>
          {p(
            "A Specter atua como ",
            term("controladora"),
            " quanto aos dados cadastrais dos Usuários e dados de uso da Plataforma. Atua como ",
            term("operadora"),
            " quanto ao Conteúdo do Usuário, hipótese em que a Banca contratante é a controladora e a Specter executa o tratamento estritamente nos limites das instruções recebidas.",
          )}
        </>
      ),
    },
    {
      id: "encarregado",
      title: "2. Encarregado pelo Tratamento (DPO)",
      body: (
        <>
          {p(
            "Cumprindo o art. 41 da LGPD, a Specter possui Encarregado formalmente designado, com canal direto de comunicação para titulares, autoridades e clientes. O Encarregado responde, em até 15 dias úteis, requerimentos relativos ao art. 18 da LGPD.",
          )}
          {ul([
            "Encarregado: dpo@specter.law",
            "Atendimento aos titulares: privacidade@specter.law",
          ])}
        </>
      ),
    },
    {
      id: "controles",
      title: "3. Controles técnicos",
      body: (
        <>
          {p("A Plataforma é operada com os seguintes controles técnicos de proteção de dados:")}
          {ul([
            <>
              {term("Criptografia ponta a ponta")} — TLS 1.3 em trânsito e AES-256 em repouso, com gerenciamento de chaves segregado.
            </>,
            <>
              {term("Segregação por banca")} — cada Banca opera em namespace lógico isolado, com chaves de criptografia próprias e impossibilidade de acesso cruzado.
            </>,
            <>
              {term("Retenção zero em provedores externos")} — contratos com provedores de modelos de linguagem proíbem armazenamento de prompts, treinamento sobre Conteúdo do Usuário e qualquer reuso.
            </>,
            <>
              {term("Auditoria imutável")} — toda interação com a Plataforma é registrada em log imutável (write-once-read-many), preservando cadeia de custódia para fins probatórios.
            </>,
            <>
              {term("Autenticação forte")} — MFA obrigatório para administradores e suporte a SSO corporativo (SAML 2.0 e OIDC).
            </>,
          ])}
        </>
      ),
    },
    {
      id: "controles-administrativos",
      title: "4. Controles administrativos",
      body: (
        <>
          {ul([
            <>
              {term("Política Corporativa de Privacidade")} aprovada pela Diretoria, com revisão semestral.
            </>,
            <>
              {term("Treinamento obrigatório")} de todos os colaboradores em LGPD, sigilo profissional e segurança da informação, no prazo de 30 dias da admissão.
            </>,
            <>
              {term("Termos de confidencialidade")} formalizados com 100% dos colaboradores, terceirizados e prestadores.
            </>,
            <>
              {term("Avaliação de Impacto")} (Relatório de Impacto à Proteção de Dados — RIPD) atualizada para cada novo módulo lançado.
            </>,
            <>
              {term("Gestão de subprocessadores")} com due diligence inicial, monitoramento contínuo e revisão anual.
            </>,
          ])}
        </>
      ),
    },
    {
      id: "direitos",
      title: "5. Atendimento a direitos do titular",
      body: (
        <>
          {p(
            "A Specter mantém canal estruturado de atendimento a requerimentos do art. 18 da LGPD, com fluxo de triagem, identificação do titular, processamento técnico e resposta formal documentada. Quando o requerimento envolver Conteúdo do Usuário (operadora), a Specter assistirá a Banca controladora no cumprimento, conforme art. 39 da LGPD.",
          )}
        </>
      ),
    },
    {
      id: "incidentes",
      title: "6. Resposta a incidentes",
      body: (
        <>
          {p(
            "Plano de Resposta a Incidentes formalizado, com simulações trimestrais (tabletop exercises), comitê multidisciplinar acionável em até 1 hora e fluxo de notificação à ANPD em conformidade com a Resolução CD/ANPD nº 15/2024.",
          )}
        </>
      ),
    },
    {
      id: "comprovacao",
      title: "7. Comprovação e certificações",
      body: (
        <>
          {p(
            "Os controles descritos são auditados externamente nos seguintes ciclos:",
          )}
          {ul([
            "ISO/IEC 27001 — auditoria anual com auditor independente acreditado.",
            "SOC 2 Type II — relatório anual disponibilizado mediante NDA.",
            "Pentest — testes de invasão semestrais por empresa especializada.",
            "Bug Bounty — programa permanente para pesquisadores externos.",
          ])}
          {p(
            "Bancas contratantes podem solicitar relatórios sumarizados, atestados de conformidade e participar de sessões de due diligence técnica.",
          )}
        </>
      ),
    },
  ],
}

/* ------------------------------------------------------------------ */
/*  CONFORMIDADE OAB                                                    */
/* ------------------------------------------------------------------ */

const OAB: LegalDoc = {
  slug: "conformidade-oab",
  category: "Jurídico",
  title: "Conformidade OAB",
  shortLabel: "Conformidade OAB",
  lastUpdated: "23 de abril de 2026",
  summary:
    "Como a Specter foi desenhada para honrar o Estatuto da Advocacia, o Código de Ética e Disciplina e o Provimento CFOAB nº 205/2021 sobre publicidade e marketing jurídico digital.",
  intro: (
    <>
      {p(
        "A Specter é uma plataforma desenhada por advogados, para advogados. Cada decisão de produto, copy, fluxo e comunicação é avaliada à luz da ",
        term("Lei nº 8.906/1994"),
        " (Estatuto da Advocacia), do ",
        term("Código de Ética e Disciplina da OAB"),
        " e, em especial, do ",
        term("Provimento CFOAB nº 205/2021"),
        ", que regula a publicidade e o marketing jurídico digital. Esta página descreve, com transparência, os compromissos assumidos.",
      )}
    </>
  ),
  sections: [
    {
      id: "estatuto",
      title: "1. Estatuto da Advocacia (Lei nº 8.906/1994)",
      body: (
        <>
          {p(
            "A Plataforma respeita as prerrogativas profissionais consagradas no art. 7º do Estatuto, em especial:",
          )}
          {ul([
            <>
              <strong>Inviolabilidade de comunicações com cliente</strong> (art. 7º, II) — Conteúdo do Usuário trafega criptografado, é processado em ambiente segregado e não é acessível a terceiros, inclusive à equipe da Specter, salvo nas hipóteses estritas de suporte autorizado pelo próprio Usuário.
            </>,
            <>
              <strong>Sigilo profissional</strong> (art. 34, VII) — toda equipe da Specter assina termo de confidencialidade vinculante e recebe treinamento específico sobre o sigilo advocatício como cláusula pétrea da operação.
            </>,
            <>
              <strong>Independência profissional</strong> — a Specter atua exclusivamente como ferramenta de apoio. Nenhuma Saída substitui o juízo do advogado, e a Plataforma jamais executa atos privativos da advocacia em nome do Usuário.
            </>,
          ])}
        </>
      ),
    },
    {
      id: "etica",
      title: "2. Código de Ética e Disciplina",
      body: (
        <>
          {p("A Plataforma e suas comunicações observam:")}
          {ul([
            <>
              {term("Discrição")} (art. 39, CED) — vedada a captação de clientela, a mercantilização do exercício e o uso de meios promocionais incompatíveis com a dignidade da profissão.
            </>,
            <>
              {term("Veracidade")} (art. 40, CED) — toda comunicação institucional da Specter é factual, sem promessas de resultado, sem comparações com colegas e sem superlativos pejorativos.
            </>,
            <>
              {term("Sobriedade")} — identidade visual e copy alinhadas ao tom editorial da advocacia tradicional. Sem chavão de SaaS, sem gamificação, sem rankings.
            </>,
          ])}
        </>
      ),
    },
    {
      id: "provimento-205",
      title: "3. Provimento CFOAB nº 205/2021",
      body: (
        <>
          {p(
            "O Provimento 205/2021 disciplina a publicidade e o marketing jurídico no ambiente digital. A Specter, embora não seja sociedade de advogados, posiciona-se como ferramenta usada por advogados — e por isso adota voluntariamente as restrições do Provimento na sua comunicação:",
          )}
          {ul([
            "vedação à divulgação de valores e descontos de honorários;",
            "vedação ao uso de termos como “sucesso garantido”, “primeiro do ranking”, “escritório nº 1”;",
            "vedação à divulgação de casos com identificação de partes;",
            "abstenção de oferta sazonal, gatilho de urgência (“últimas vagas”) e linguagem mercantilista.",
          ])}
          {p(
            "Adicionalmente, a Specter assessora as Bancas contratantes, mediante orientação, a configurar a Plataforma de modo a respeitar o Provimento em suas próprias comunicações geradas com apoio do Architect e dos demais agentes.",
          )}
        </>
      ),
    },
    {
      id: "atos-privativos",
      title: "4. Atos privativos da advocacia",
      body: (
        <>
          {p(
            "A Plataforma jamais pratica atos privativos previstos no art. 1º do Estatuto. A Saída gerada é insumo técnico — peça preliminar, dossiê, transcrição, cálculo, parecer de apoio — sempre subordinada à revisão, validação e assinatura por advogado regularmente inscrito na OAB. A Specter não constitui sociedade de advogados, não exerce postulação, não emite parecer vinculante e não estabelece relação advogado-cliente com o destinatário final.",
          )}
        </>
      ),
    },
    {
      id: "publicidade-banca",
      title: "5. Apoio à publicidade da Banca",
      body: (
        <>
          {p(
            "Quando a Banca utiliza a Specter para gerar conteúdos institucionais (sites, artigos, comunicações via Architect), a Plataforma incorpora salvaguardas que orientam o Usuário a observar o Provimento 205/2021 — alertando, por exemplo, contra o uso de superlativos, identificação de clientes e divulgação de honorários. A responsabilidade final pela publicação permanece, nos termos da regulação, do advogado responsável.",
          )}
        </>
      ),
    },
    {
      id: "denuncia",
      title: "6. Canal de denúncia ético",
      body: (
        <>
          {p(
            "A Specter mantém canal direto para que advogados, clientes e a própria OAB reportem qualquer percepção de uso indevido da Plataforma. Toda manifestação é tratada confidencialmente e respondida formalmente.",
          )}
          {ul([
            "Canal: etica@specter.law",
            "Comissão de Ética interna com representante da advocacia tradicional.",
          ])}
        </>
      ),
    },
  ],
}

export const LEGAL_DOCS: LegalDoc[] = [TERMOS, PRIVACIDADE, LGPD, OAB]

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((d) => d.slug === slug)
}
