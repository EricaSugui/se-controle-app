# Fluxo de telas — o que o usuário vê e faz hoje

> Escrito em 2026-07-26 e atualizado em 2026-11-18 para servir de FONTE em
> conversas de produto/UX (inclusive com IAs externas ao repositório).
> Descreve as telas e fluxos do **Tenência** como EXISTEM hoje, sem
> detalhes de implementação. Par de negócio no backend:
> `se-controle-backend/docs/visao-dominio.md` (modelo mental),
> `tenencia.md`, no workspace privado, em `docs/produto/visao/` (marca e
> posicionamento) e `backlog.md` (roadmap).
>
> Primeiro uso, ajuda contextual e estados vazios em detalhe:
> [`onboarding.md`](./onboarding.md).

## Onde o app roda

- **Web** no navegador, com sessão mantida ao recarregar a página.
- **Instalável como app** (PWA): no Android e no iPhone, "Adicionar à tela
  de início" abre o Tenência em tela cheia, com ícone próprio.
- **App Android** (APK) distribuído para grupos de testadores pelo Firebase
  App Distribution. Ao reabrir o app, a pessoa continua logada.
- Não há app nativo iOS; no iPhone o caminho é a PWA.
- **Escolher arquivo** (importar extrato e anexar comprovante) funciona na
  web e no app Android (este a partir da versão 1.2.0), assim como "Tirar
  foto". Nos dois, a foto é reduzida e o QR da NFC-e é lido no aparelho.
- Em **homologação**, uma faixa no topo avisa "Ambiente de homologação".

## Moldura

- **Mobile**: 5 abas na barra inferior. **Desktop/web**: as mesmas rotas
  com sidebar lateral — nenhuma tela é duplicada, muda só a moldura.
- Acesso: login por e-mail/senha (Supabase). Cadastro novo, confirmação de
  e-mail, recuperação de senha e entrada por **convite** (link que já
  vincula a pessoa à casa). Pessoa criada sem login (ex.: a irmã da autora) entra
  depois vinculando a conta.
- No app Android, quando há versão nova publicada, uma faixa no topo oferece
  **Atualizar** (abre o endereço de download) ou **Agora não** (volta na
  próxima vez que o app for aberto do zero).
- Abaixo da **versão mínima** (Android pelo Remote Config, web pela geração
  publicada), o app abre só a tela "Atualize o Tenência para continuar",
  sem o login.
- Durante a **manutenção parcial** (ligada por SQL, por exemplo numa
  migration), uma faixa no topo diz que dá para consultar, mas não para
  lançar ou alterar; quem tenta gravar recebe a mesma mensagem. A faixa some
  sozinha quando a manutenção acaba (o app confere de minuto em minuto).
- Usuários já cadastrados recebem convites de casa no **sino** de
  notificações; novos usuários recebem o convite por e-mail.
- Toda pessoa com login tem um **espaço pessoal** ("Pessoal"): o lugar do
  que é só dela, sem rateio. No modelo é uma Casa (Casa Pessoal), mas a
  interface **nunca** a chama de casa: diz "Pessoal" e, em frases, "seu
  espaço pessoal". Aparece primeiro nos seletores; não aparece em Mais →
  Casas (não há o que gerenciar nela).

## Primeiro uso

- **"Onde você mora?"** (espaço por moeda): quem ainda não respondeu vê uma tela cheia, uma vez, logo
  depois do login, com Brasil, Estados Unidos e Japão (cada um com a moeda). O país define a moeda do
  espaço pessoal ("Pessoal"); se o espaço ainda não tem lançamento, ele muda para a moeda do país. Só
  aparece quando o back devolve `pais_residencia: null` em `/auth/me`; sem o campo (back antigo), não.
- Quem ainda não começou o onboarding é levado ao wizard **"Comece aqui"**:
  escolhe como pretende usar (vida financeira própria, casa compartilhada
  ou entrada por convite) e segue os passos sugeridos. Na etapa 2: "Seu
  espaço" (o espaço pessoal já está pronto), "Configure sua casa" (criar a
  casa compartilhada) ou "Sua casa" (já participa por convite). Pode pular a
  qualquer momento e reabrir depois pela Ajuda.
- O **Dashboard** mostra o checklist "Primeiros passos", calculado a partir
  da casa principal (casa principal definida, categorias disponíveis,
  conta ou cartão, primeiro gasto, combinado — este opcional). Cada item
  leva à tela onde se resolve; o checklist some quando tudo está feito.
- Telas vazias explicam o que falta e oferecem a ação seguinte (criar casa,
  registrar primeiro gasto, adicionar conta ou cartão...).

## As 5 abas

### 1. Dashboard
Estado do mês por casa: receitas, gastos, saldo e "minha parte" (pelo
combinado de custeio). Alterna eixo **competência/caixa** e mês. Abre na
**casa principal** escolhida no perfil. É o mapa, não o tribunal — mostra
situação, não julga. O sino da barra superior permite consultar e aceitar
convites pendentes. No iPhone ou iPad pelo navegador aparece o cartão "Use o
Tenência como app", que abre os 3 passos de "Adicionar à Tela de Início"; some
com "Agora não" (30 dias), "Não mostrar mais" ou depois que o app é aberto pelo
ícone.

### 2. Despesas
Rota e tela "Despesas" (`/despesas`); no código e na API, "compras". Par
com Receitas e com "Despesas fixas".
- **Lista** do mês, com o seletor **Competência | Caixa** (na URL; abre em
  Competência). Competência: uma linha por compra, no mês a que pertence.
  Caixa: uma linha por **parcela** que sai do caixa no mês (no cartão, as
  da fatura que vence no mês), mostrada pela **data da compra**, como a
  fatura nos apps de banco ("2/3"). Celular: agrupada por dia (total do
  dia; "Hoje"/"Ontem" só no mês atual), linha compacta com ›, e o toque abre
  a janela de detalhes com **Ver detalhes**, Editar e Excluir. Desktop:
  tabela ordenável; a **linha inteira abre a leitura** (no painel ao lado na
  tela larga), e a linha tem os links **Ver**, **Editar** e **Excluir**.
  Lançamentos vinculados a conta recorrente levam o ↻.
- **Editar, por situação:** quem não lançou nem administra a casa não vê
  Editar nem Excluir (o motivo aparece). Despesa que **já entrou num
  acerto** não se edita: à vista, o Editar vira **Corrigir valor** (a antiga
  fica cancelada, entra outra, e o próximo acerto ajusta); parcelada ou em
  outra moeda, só excluindo e lançando de novo. Excluir uma despesa acertada
  avisa que ela não some: fica cancelada, e o próximo acerto ajusta.
- **Leitura da despesa** (`/despesas/[id]`, `DespesaLeitura`): tudo o que o
  app sabe, sem formulário: pagamento (forma, conta, cada parcela com data e
  fatura, canceladas, as partes da compra paga por mais de um meio), quando,
  casa e acerto (quem paga, como entra no acerto, em que acerto entrou),
  estornos, comprovantes, imposto de renda e origem (conta recorrente, quem
  lançou e quando). Registrar estorno e anexar comprovante se faz dali. Os
  links de outras telas (acerto, conferência de saldo, estornos) abrem a
  leitura. O formulário fica em `/despesas/[id]/editar`, que também tem
  **Excluir despesa** (com confirmação).
- **Nova despesa** (formulário único, `NovaDespesa`): no topo, a pergunta
  opcional "É pagamento de uma conta recorrente?". Ligada, funciona como um
  campo de seleção: a lista (mês de referência com ‹ ›, busca, situação de
  cada conta) abre numa janela, e na tela fica só a conta escolhida, com
  "Trocar". Escolher uma conta ajusta casa e pessoa ao contrato (da casa:
  fixa a casa e pré-seleciona quem usa; pessoal: fixa a pessoa dona),
  preenche categoria, descrição e valor vazios e herda o meio padrão do
  contrato. Conta já paga pede confirmação. Depois o form: **Lançar em** ("Pessoal" ou a casa; some para
  quem só tem o espaço pessoal; já vem com a casa principal), quem gastou
  (não aparece no espaço pessoal),
  categoria (selector visual), descrição, À vista ou Parcelado (parcelado: parcelas ao lado do valor de
  cada parcela), forma de pagamento e depois a conta que combina com ela (crédito: cartões; débito, PIX e
  boleto: contas correntes, o boleto também a carteira; dinheiro: "dinheiro de quem?"), data (competência derivada da data, editável). Ao
  salvar, volta para a lista. Ajuda curta junto dos conceitos.
- **Detalhe/edição** de uma compra, com rateio por pagadores quando a
  compra é exceção ao combinado. Em casas sem combinado, o bloco "Acerto
  de contas" não aparece.
- **Estorno**: no detalhe da despesa, "Registrar estorno" (quanto voltou,
  quando e onde), total ou parcial. Nasce uma linha negativa, em verde, no
  mês em que o dinheiro voltou; a original ganha a marca "estornada" (ou
  "estornada em parte") e não se altera enquanto houver estorno. O estorno
  não se edita: dele se abre a despesa original, ou se exclui. Ainda não
  vale para despesa em outra moeda.
- **Estorno a identificar**: na revisão do extrato, "Já lancei a compra, mas
  não sei qual é" pede só casa e categoria. No detalhe dele, "Dizer de qual
  compra" liga depois.
- **Várias despesas numa linha do extrato** (saída): a linha fica resolvida na primeira
  despesa ligada e mostra o total ligado e o que falta ("Faltam R$ 160,00",
  "Fechada" ou "Passa R$ X"; passar só avisa). "Ligar outra despesa" busca em todas
  as casas da pessoa (sem texto, as próximas da data, com as de valor igual ao que
  falta primeiro; com texto ou valor, qualquer data; parcelada pede a parcela quando a
  linha não diz). "Criar despesa" já vem com o valor que falta. "Soltar" tira uma
  despesa sem apagá-la; "Desfazer" solta todas. Entrada (estorno) continua 1:1. O app
  avisa o back com `conciliacao-multipla` no `X-App-Suporta`.
  Quando duas ou três despesas sem extrato, da mesma conta e até 15 dias da linha, somam
  exatamente o que falta, a tela sugere "Estas despesas somam o valor" com "Ligar as N";
  só sugere, e a pessoa confere antes.
- **A loja parou de cobrar** (despesa parcelada): para parcelas que não vão
  aparecer na fatura (a dica ⓘ explica quando é estorno). Escolhe-se de qual
  parcela em diante. As parcelas saem da despesa, com "Desfazer cancelamento"; se ela
  já entrou num acerto, fica como está e nasce um estorno com um valor
  negativo em cada uma dessas faturas.

### 3. Receitas
Espelho de Despesas (simetria entre receitas e despesas).
- **Lista** igual à de Despesas (seletor Competência | Caixa, agrupamento
  por dia e detalhes no celular, tabela e painel lateral no desktop). Caixa:
  receitas com data no mês, pela data do recebimento (sem data ficam de
  fora). Linha: valor, descrição (ou a origem) e, abaixo, origem e pessoa.
  Como em Despesas, a linha da tabela abre a **leitura**, com os links Ver,
  Editar e Excluir, e o quadro do celular tem **Ver detalhes**. Receita não
  entra em acerto: com permissão, sempre se edita.
- **Leitura da receita** (`/receitas/[id]`, `ReceitaLeitura`): líquido,
  descontos, bruto, outra moeda e conta onde entrou; data e competência;
  casa, quem recebeu e origem; receita recorrente, quem lançou e quando.
  O formulário fica em `/receitas/[id]/editar`.
- **Nova receita** (formulário único, `NovaReceita`): no topo, "É
  recebimento de uma receita recorrente?", mesmo seletor da despesa.
  Escolher uma receita ajusta casa e pessoa ao contrato (na receita da
  casa, a pessoa é pré-selecionada uma vez e "Nenhuma" é respeitada),
  preenche origem, descrição e valor vazios e usa a conta de destino
  padrão. Depois o form: **Lançar em** (como na despesa),
  quem recebeu (não aparece no espaço pessoal), origem, descrição, valor líquido (o que entrou; com "Teve descontos?", os descontos e o bruto calculado), conta
  de destino, data, competência. Ao salvar, volta para a lista.
- **Edição** de uma receita.

### 4. Projeção
Saldo projetado por conta: saldo base + o que vai entrar/sair (receitas
esperadas, parcelas, faturas, despesas fixas) até a data escolhida. Exibe
os avisos de configuração incompleta (cartão sem conta de débito, contrato
sem meio padrão etc.) — guiam, não bloqueiam.

### 5. Mais (hub de gestão)
A tela abre em **cards por grupo**: Planejamento (despesas fixas, receitas
fixas, metas, dívidas), Contas e documentos (cartões e contas, importar
extrato, comprovantes, imposto de renda), Casa (gerenciar casas, repasses,
relatórios, convidar) e Você (perfil, ajuda, administração). Cada card tem
ícone, nome e uma linha dizendo para que serve; 2 por linha no celular, 3 ou
4 nas telas maiores. **Sair** fica no pé, discreto.
- **Metas** — lista, criação e edição.
- **Cartões e contas** — lista, novo, detalhe; **faturas** do cartão. **Moeda da conta** (cabeçalho `conta-com-moeda`): o cadastro escolhe a moeda (reais por padrão), a lista mostra a moeda fora de reais e esconde "Conferir saldo"; conta em outra moeda não entra na importação de extrato, só se compartilha com casa da mesma moeda, e os seletores de conta de despesa, receita e contratos mostram só as contas da moeda da casa. **Espaço por moeda** (cabeçalho `espaco-por-moeda`): ao cadastrar uma conta própria numa moeda em que a pessoa não tem casa, o app avisa, confirma e cria o espaço pessoal daquela moeda ("Espaço dólar" etc.) antes de gravar a conta; com casa na moeda (fora de reais), mostra onde a conta fica disponível. O espaço extra aparece com o próprio nome nos seletores, logo depois de "Pessoal"
  (lista e detalhe); **visibilidade/compartilhamento** com casas
  (incl. compartilhar saldo, opt-in). **Quem mais gerencia esta conta**:
  o titular escolhe pessoas (com login, de uma casa em comum) que importam
  extratos e editam a conta; quem cadastra uma conta para outra pessoa passa
  a gerenciá-la. Quem gerencia vê "você gerencia" na lista e não troca o
  titular, não compartilha nem ativa/desativa.
- **Importar extrato** — escolher a conta corrente ou o cartão e o arquivo
  do banco (extrato: Itaú TXT, OFX ou PDF, Nubank CSV ou OFX, BTG Excel, Mercado Pago PDF; fatura:
  Itaú `.xlsx` ou PDF, BTG `.xlsx`/`.ods`, Nubank CSV, Mercado Pago PDF, pedindo a
  senha quando o PDF ou a planilha `.xlsx` tem). Se o nome no cabeçalho do arquivo não for o do
  titular da conta, pergunta antes de gravar (Importar mesmo assim / Não
  importar). Reenvios sem nada novo não aparecem na lista (salvo se forem o
  único registro de uma fatura), e cada
  pendência conta só na importação que a trouxe. Mostra o resumo (novas, já vistas, saldos
  ignorados, avisos) e a lista de importações com quantos faltam revisar.
  **Excluir** (na linha da importação, para quando foi feita na conta
  errada): a confirmação diz quantas linhas saem e quantas ficam (as que
  vieram também em outra importação), as transferências desfeitas, e lista
  as despesas e receitas ligadas; as da conta da importação vêm marcadas
  para excluir junto, e a pessoa pode desmarcar (as desmarcadas ficam, só
  soltas do extrato; a acertada vira estorno).
  **Revisão**: filtros Para revisar / Resolvidos / Todos, sugestão na
  lista, e um painel por movimento (ao lado no desktop largo, tela cheia no
  celular) com a evidência do banco, a pergunta ("Vamos entender para onde
  foi") e as decisões: **criar despesa/receita** (formulário já preenchido
  com valor, data real, favorecido, conta, forma de pagamento e o que a
  sugestão trouxer; numa parcela "5 de 12", cria a compra inteira),
  **já lancei** (candidatos, inclusive a parcela de uma compra já lançada)
  e **não é gasto nem receita** (motivo e observação). Depois de decidir,
  vai para o próximo (opcional) e pode desfazer. Na fatura, o topo mostra a
  **conferência** do total do banco com o da fatura do Tenência.
  **Pagamento de fatura** (back 3.62.0): numa saída da conta marcada como
  pagamento de fatura, o painel pergunta **qual fatura foi paga**, com as
  faturas dos cartões que vencem perto (a sugerida já marcada, quando o nome
  do cartão está no extrato ou o valor é o que falta) e "Sem fatura" (cartão
  fora do Tenência). Resolvida, a linha mostra a fatura e permite trocar. A
  **tela da fatura** (Cartões e contas → faturas) mostra a situação (em
  aberto, paga em parte, paga, parcelada, paga a mais), os pagamentos
  ligados (soltar) e "Ligar pagamento do extrato". **Par com o cartão**: a
  saída na conta e o crédito "PAGAMENTO" na fatura do cartão (mesmo valor,
  até 5 dias) aparecem como a outra ponta; concluir com ela marca as duas, com
  a mesma fatura do cartão, e desfazer qualquer uma volta as duas. Linha
  resolvida sem par mostra "Ligar ao crédito no cartão" (ou "à saída na conta").
- **Comprovantes** — a **caixa de entrada**: notas (foto ou PDF) guardadas
  que ainda não têm despesa. Escolhe a casa, **anexa um arquivo** ou **tira
  uma foto** (no celular abre a câmera). Imagem, da câmera ou escolhida,
  mostra antes **Enviar assim mesmo** ou **Recortar** (retângulo que começa na
  foto inteira), além de **Girar** para a que saiu de lado (o QR da nota fiscal só é
  procurado em casa do Brasil); só o recorte é enviado, e foto grande é reduzida antes de ir), vê o original
  (link temporário), **preenche os dados da nota**
  (estabelecimento, CPF/CNPJ do emitente, data, valor e moeda, observação:
  o que a nota diz, separado da despesa), **acha a despesa que combina**
  ("Achar despesa": mesmo valor, até 5 dias da data da nota, nome parecido
  primeiro; abre sozinho ao salvar os dados com valor) para **ligar** em vez
  de lançar de novo, ou **cria a despesa já preenchida** com a nota (em
  dólar, com o valor em reais pela cotação), ou **deixa para depois** (a nota segue
  na caixa de entrada), e também **liga a uma despesa** (lista
  dos meses, com setas). Excluir só desativa: o arquivo fica guardado. O
  mesmo bloco aparece **dentro da despesa** (editar): lista os comprovantes
  dela, anexa, liga um da caixa de entrada ou tira da despesa. Arquivo
  repetido na casa avisa, mas é guardado. Na mesma tela, **Exportar para o
  contador**: período (atalhos Este mês, Mês passado, Este ano, Ano passado,
  ou datas livres) e "Baixar pacote (ZIP)": os arquivos originais mais uma
  planilha (indice.csv, para abrir no Excel) que liga cada arquivo à
  despesa, com a conferência de que nenhum arquivo foi alterado. O período
  vale pela data da despesa; sem comprovantes no período, avisa. Em ambiente sem armazenamento (TCC) a seção some.
  Abaixo dos botões de envio, o aviso de que o arquivo é guardado como está
  (CPF, dados de saúde) e quem vê. Enviar é liberado por grupo (Administração
  → Grupos → Envio de comprovantes); quem não está vê só o aviso, e continua
  vendo e apagando o que já enviou. **Apagar para sempre** é só de quem
  enviou; o admin da casa arquiva.
- **Meus comprovantes** (link no pé de Comprovantes; não tem card próprio em
  Mais) — tudo o que a pessoa enviou, agrupado por casa, com
  **Baixar tudo (ZIP)** e por casa. Em casa de onde saiu: ver, baixar, deixar
  privado e apagar, sem os dados da despesa.
- **Imposto de renda** — revisão das despesas **dedutíveis** do ano (hoje o
  Brasil: saúde e educação). A categoria só **sugere**; aqui você decide,
  despesa por despesa: **dedutível** (com a natureza e o **beneficiário**, a
  pessoa a quem a despesa serviu, com ou sem login, diferente de quem pagou)
  ou **não dedutível**. Abas Para revisar / Dedutíveis / Não dedutíveis, com
  filtro de beneficiário e o que falta em cada uma (beneficiário,
  comprovante, CPF/CNPJ do prestador). A mesma marcação está em **editar
  despesa**, no bloco "Imposto de renda". No fim da tela, **Baixar pacote
  (ZIP)**: os comprovantes das dedutíveis do ano em pastas por beneficiário
  e natureza, mais resumo, prestadores, índice e LEIA-ME (não calcula
  limites nem gera o arquivo da Receita). O **país da casa** (Gerenciar
  casas, e Perfil para o espaço pessoal) decide as naturezas; país sem
  regras esconde a marcação.
- **Despesas fixas** — status do mês (em dia/atrasado), lista de
  **contratos** (com linhagem de versões), novo contrato, com **Pertence a**
  ("Pessoal" ou uma casa; "Pessoal" grava no espaço pessoal),
  **registrar pagamento** (abre o formulário único de Nova despesa já com a
  conta e o mês escolhidos; ao salvar, volta para a lista), **justificar**
  (exceção do mês) e **reajuste** (valor novo + início da nova vigência —
  atômico no backend).
- **Receitas fixas** — espelho: status, contratos, novo,
  **registrar recebimento** (formulário único de Nova receita, já com a
  receita e o mês escolhidos), justificar, reajuste.
- **Relatórios** — "Para onde foi meu dinheiro?" (matriz categoria ×
  pessoa da casa, com período e eixo) e **Fechamento mensal** (com filtro
  de casa).
- **Gerenciar casas** — só as casas compartilhadas (o espaço pessoal não aparece aqui);
  lista, nova, detalhe (membros com e-mail e
  papéis), **combinado de custeio** (percentuais por mês) e **acerto de
  contas** (saldo corrente entre as pessoas, quadro **quem paga quem** com a sugestão
  de transferências para zerar, que preenche o registro ao tocar, extrato mensal, registrar
  pagamento/adiantamento; despesas excluídas depois de um acerto aparecem à
  parte, sem contar como pagamento), histórico de acertos confirmados e detalhe do
  relatório persistente. Cada acerto mostra **só o seu período** (saldo anterior, despesas
  novas, mudanças em despesas já acertadas e pagamentos), a lista traz o total do período e
  **Ver tudo desde o começo** abre a conta inteira. PDF e CSV seguem o que está na tela.
  O combinado pode ser desativado para a casa quando não houver rateio entre
  pessoas; nesse caso cada gasto conta integralmente para quem pagou.
- **Convidar** — gera convite para entrar numa casa.
- **Ajuda e como usar** — primeiros passos, como registrar um gasto, caixa
  e competência, combinado, acerto, importar extrato e fatura, relatórios e
  convites; permite rever o wizard de primeiro uso e mostra como instalar
  no iPhone.
- **Perfil** — dados da pessoa, fuso horário e **casa principal**.
- **Administração** — só para admin do sistema: gestão dos catálogos
  (categorias, formas de pagamento, origens de receita).

## Fluxos que cruzam telas (os que importam para pensar UX)

1. **Primeiro acesso**: cadastro/login → wizard "Comece aqui" → criar ou
   entrar numa casa → primeira despesa → Dashboard com o checklist
   "Primeiros passos".
2. **Lançar uma despesa do dia a dia**: Despesas → Nova → salvar. Competência
   default deriva da data escolhida.
3. **Mês a mês das fixas**: duas portas para o mesmo formulário.
   (a) Mais → Despesas fixas → status mostra o que falta → "registrar
   pagamento" abre a Nova despesa com a conta já escolhida → salvar volta
   para o status, com a conta "paga". (b) Despesas → Nova → "É pagamento
   de uma conta recorrente?" → escolher a conta. Se não vai acontecer no
   mês: "justificar". Receitas fixas: o mesmo, com "registrar recebimento".
4. **Reajuste de contrato**: Despesas/Receitas fixas → contrato →
   Reajuste → informa valor novo + a partir de quando. Uma ação só.
5. **Acerto entre pessoas** (casa compartilhada): Mais → Casas → casa →
   Acerto → vê quem deve quanto → confirma o acerto de forma irreversível ou
   registra o pagamento/adiantamento quando a transferência acontece. O
   histórico permite consultar o snapshot e gerar novamente PDF/CSV.
6. **Entrada de um familiar**: quem convida gera o convite em Mais →
   Convidar; usuários existentes aceitam pelo sino e novos usuários
   definem nome e senha pelo link do e-mail, entram na casa certa e voltam
   para o login.
7. **Esqueci a senha**: login → recuperar senha → link no e-mail →
   redefinir senha.
8. **Pôr o mês em dia com o banco**: Mais → Importar extrato → conta ou
   cartão + arquivo → revisar movimento a movimento (as sugestões e a
   memória do que foi decidido antes aceleram) → as despesas e receitas
   criadas aparecem em Despesas, Receitas e no Dashboard como qualquer
   lançamento. Importar de novo o mesmo período não duplica; dá para parar e
   continuar depois. Numa entrada de dinheiro (ou crédito na fatura), "É
   Tocar em "Revisar" numa sugestão nunca grava sozinho: abre o passo já
   preenchido, e só "Concluir" (ou salvar o formulário) decide. "É
   estorno de uma compra" pergunta de qual, com as mais prováveis no alto; se
   a despesa já tem um estorno desse valor registrado à mão, pergunta se é
   aquele (só liga) ou outro (cria).

## Carteira (dinheiro vivo)

- Cada pessoa com login ganha a **Carteira**, que aparece em Mais → Cartões e
  contas com o saldo. Não se edita nome, não se desativa e não se compartilha.
- Ao abrir: **quanto você tem na mão agora** (ponto de partida do saldo; o que
  for lançado depois, com data de hoje em diante, desconta na hora) e **quem pode
  lançar por você** (quem for marcado vê a carteira e o saldo).
- Antes de guardar um valor diferente do lançado, a tela mostra quanto falta ou
  sobra e pede para lançar antes o que for lembrado.
- Na despesa, a forma **Dinheiro** tira a conta de banco ou cartão e o gasto sai
  da carteira. Quem foi autorizado por alguém da casa vê **Dinheiro de quem?**.
- Despesa em dinheiro lançada antes da carteira continua fora dela.
- Na receita, a carteira é um dos destinos.
- Saldo negativo avisa enquanto a despesa é digitada, logo depois de salvar, na
  lista de contas e na tela da carteira. Só avisa, não impede.
- Na tela da carteira, **Saquei** e **Depositei** movem o dinheiro entre uma
  conta do banco e a carteira (não é gasto nem receita), com a lista dos últimos
  e **Desfazer**. Só aparecem contas que a pessoa cadastrou ou gerencia. Se o
  extrato for importado depois, a linha é oferecida para o mesmo saque.
- Saque ou depósito com data anterior ao valor na mão avisa que o saldo da
  carteira não muda.
- Ainda não: criar o saque a partir da linha do extrato.

## Conferir saldo

Na revisão de um extrato de conta, **Transferência ou repasse** registra que o dinheiro foi para
(ou veio de) outra conta: o saldo das duas muda na hora e não é gasto nem receita. Só aparecem
contas que a pessoa acompanha; as de outra pessoa titular ficam à parte, como **repasse** (só mexe
no acerto se marcado **Quita o acerto**, numa casa com custeio das duas pessoas). A linha do outro extrato se liga à mesma transferência (vem sugerida), e até lá ela aparece
como "falta o outro lado", exceto quando o destino é uma aplicação sem extrato. Dali dá para cadastrar
a outra conta. Linha antes marcada só como "transferência" ganha "Informar a outra conta". Desfazer
cancela a transferência inteira, com confirmação.

Quando os dois extratos já foram importados, a revisão abre com o quadro **Pares encontrados em outros
extratos**: transferências vêm marcadas, repasses desmarcados, e **Confirmar** liga as duas linhas de
cada par. Linha com mais de um par possível é listada à parte para escolher nela. Par desfeito não volta
a ser proposto.

Quando valores ou datas não batem, **ligar à mão** lista linhas e transferências até 15 dias, com
qualquer valor, e mostra a diferença antes de concluir; cada conta usa o próprio valor. Na linha
resolvida há **Ver histórico** e, se as duas linhas estão ligadas, **Soltar só esta linha**.

Sem acesso à conta da outra pessoa, o repasse é registrado escolhendo **só a pessoa**: fica pendente
e só o saldo conhecido muda. Ela confirma em **Mais → Repasses** (dizendo a conta) ou ligando a linha
do próprio extrato, e só então "Quita o acerto" abate a dívida; também pode **contestar**, o que mantém
o repasse pendente e avisa quem registrou, que pode desfazer. O Dashboard avisa quando há repasse
esperando confirmação ou contestado.

Na revisão de um extrato de conta, a opção **Pagamento de acerto** liga a linha a um pagamento já
registrado no acerto (com um só parecido, ele vem sugerido) ou registra um novo, escolhendo a casa e
a outra pessoa. Muda o saldo da conta, abate no acerto e não é gasto nem receita; quem recebeu liga a
linha do próprio extrato ao mesmo pagamento.

Na revisão de um extrato de conta, o quadro **Conferência** compara o saldo que
o arquivo informa no último dia com o saldo do Tenência e separa a diferença:
linhas sem efeito, faturas, lançamentos sem linha, datas ou valores diferentes e
o que fica sem explicação. O quadro mostra o saldo de partida usado e oferece
**Corrigir saldo de partida**: começar pelo primeiro saldo do extrato ou acertar
pelo dia conferido, com o resultado antes de confirmar e desfazer depois. Se o arquivo não traz saldo, e também em Cartões e
contas → **Conferir saldo**, a pessoa digita o saldo e o dia. Só o titular e
quem gerencia a conta. Nenhum lançamento é criado ou alterado.

## O que a tela NÃO faz (por design)

- Não edita totais nem "fecha" mês na mão — resumos são todos derivados.
- Não lança nada sozinha a partir do extrato — cada movimento importado
  espera a decisão da pessoa; importar parte de um mês não "fecha" o mês.
- Não apaga nada — contratos encerram, cadastros desativam.
- Não mistura casas em nenhuma visão.
- Reembolso não vira receita — vive só no acerto.
- Não bloqueia o uso até o checklist de primeiro uso estar completo.
