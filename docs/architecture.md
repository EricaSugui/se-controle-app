# Arquitetura do app

> Atualizado em 2026-11-18. O que cada tela FAZ está em
> [`fluxo-telas.md`](./fluxo-telas.md); este documento é o mapa técnico.
> Onboarding e ajuda: [`onboarding.md`](./onboarding.md).
> Aprendizados técnicos: [`lessons-learned/`](./lessons-learned/).

## Nome do produto × nome técnico

O produto se chama **Tenência** — é o nome que aparece para o usuário
(título da aba, sidebar, login, manifest PWA, nome do app no Android,
e-mails). **Se Controle** continua como nome técnico e não deve ser
trocado sem uma migração planejada:

| Onde | Valor | Por que não muda |
|---|---|---|
| `package.json` → `name` | `se-controle-rn` | nome do pacote/repositório |
| `app.json` → `slug` | `se-controle` | vinculado ao projeto EAS (`projectId`) |
| `app.json` → `scheme` | `secontrolern` | deep links já emitidos |
| Android `applicationId` / `namespace` | `com.ericasugui.secontrole` (flavor `prod`; `tcc` e `dev` usam sufixo `.tcc`/`.dev`) | identidade do app no Firebase e na loja; trocar = app novo |
| Backend | `se-controle-backend` | repositório e URL da API |

Texto visível ao usuário usa sempre "Tenência". Referência da decisão de
marca: `tenencia.md`, no workspace privado (`docs/produto/visao/`).

## Rotas (Expo Router)

```
app/
├── _layout                    ← AuthProvider + OnboardingProvider; segura a
│                                splash até auth e onboarding inicializarem
├── +html                      ← shell web: lang pt-BR, metas PWA/iOS, manifest
├── index                      ← trata o hash dos links do Supabase (invite,
│                                signup, recovery) e redireciona p/ (app) ou (auth)
│
├── (auth)/                    ← login, cadastro, confirmacao, convidado,
│                                recuperar-senha, redefinir-senha
│
└── (app)/
    ├── _layout                ← 5 abas (mobile) / sidebar (desktop) — fonte única em
    │                            src/navigation/abas.ts; banner de ambiente; sino;
    │                            redireciona p/ onboarding quando status = not_started
    ├── dashboard/index        ← inclui o checklist de onboarding
    ├── despesas/              ← index (lista), novo, [id] (leitura), [id]/editar
    ├── receitas/              ← index (lista), novo, [id] (leitura), [id]/editar
    ├── projecao/index         ← saldo projetado
    ├── onboarding/index       ← wizard "Comece aqui" (aba oculta da sidebar)
    └── mais/                  ← hub de gestão
        ├── index              ← cards por grupo (Planejamento, Contas e documentos,
        │                         Casa, Você); Sair no pé
        ├── metas/             ← index, novo, [id]
        ├── cartoes-contas/    ← index, novo, [id], faturas, fatura (situação e
        │                         pagamentos ligados), carteira, conferir, visibilidade
        ├── dividas/           ← index, nova, [id], quitar
        ├── comprovantes/      ← index, meus
        ├── imposto-de-renda/  ← index (jornada fiscal escondida)
        ├── receber-arquivo    ← destino do "Compartilhar para o Tenência" (Android)
        ├── importar-extrato/  ← index (importar + lotes, excluir importação), [id]
        │                         (revisão, com PainelMovimento)
        ├── repasses           ← repasses esperando confirmação (confirmar,
        │                         contestar, desfazer)
        ├── despesas-fixas/    ← index (status), contratos, novo, [id], pagamento (→ NovaDespesa), justificar, reajuste
        ├── receitas-fixas/    ← index (status), contratos, novo, [id], recebimento (→ NovaReceita), justificar, reajuste
        ├── relatorios/        ← index (fechamento mensal), despesas (matriz categoria×pessoa)
        ├── casas/             ← index, nova, [id], combinado, acerto,
        │                         acertos (histórico), acerto-detalhe (snapshot)
        ├── convidar
        ├── ajuda              ← central "Ajuda e como usar"
        ├── perfil             ← fuso horário e casa principal
        └── administracao      ← catálogos; só admin_sistema
```

- `(auth)` e `(app)` são route groups — não viram segmento de URL.
- **Uma árvore de rotas só para mobile e desktop**: o layout de `(app)`
  alterna abas embaixo × sidebar lateral pelo breakpoint
  (`useBreakpoint`); nenhuma rota é duplicada.
- A aba `onboarding` existe em `ABAS` com `exibirNaSidebar: false`; o
  layout só a mostra enquanto o onboarding está `not_started` ou
  `in_progress`. Fora disso recebe `href: null`: toda aba precisa ser
  declarada no `<Tabs>`, senão o expo-router a recria sozinho, sem ícone.
- Abas: Dashboard, Despesas, Receitas, Projeção e Mais (Metas fica em Mais).
- `popToTopOnBlur`: ao sair de uma aba, a pilha dela volta à primeira
  tela. As pilhas de Gastos, Receitas e Mais declaram
  `unstable_settings.initialRouteName = 'index'`, para que uma tela interna
  aberta direto (atalho de outra aba, link, recarregar) tenha a tela
  principal embaixo e mostre o botão de voltar.

## src/

```
src/
├── components/
│   ├── ui/                    ← agnóstico de negócio: Button, Sheet, Sidebar,
│   │                            CurrencyInput, DatePickerField, MonthPicker,
│   │                            EmptyState, ContextualHelp, EnvironmentBanner,
│   │                            NotificationBell, selectors (Categoria/CartaoConta/
│   │                            FormaPagamento — chip + bottom sheet, usam
│   │                            icone/cor do banco), escolherArquivo (input
│   │                            file na web; expo-document-picker e câmera no app, ver fotoNoAparelho;
│   │                            QR no app pelo módulo local modules/leitor-qr, com ZXing)
│   └── domain/                ← conhece o domínio: forms de compra/receita/
│                                contratos/meta/cartão, OnboardingChecklist,
│                                charts (projeção, gastos) e PainelMovimento
│                                (revisão de uma linha do extrato). NovaDespesa
│                                e NovaReceita aceitam preValores e devolvem o
│                                registro criado
│
├── context/
│   ├── AuthContext            ← sessão Supabase, pessoa logada (/auth/me)
│   └── OnboardingContext      ← estado do onboarding da pessoa
├── hooks/                     ← useBreakpoint, useDashboard, useHover
├── navigation/abas.ts         ← fonte única das abas (Tabs + Sidebar leem daqui)
│
├── services/
│   ├── api/                   ← 1 módulo por recurso do backend (client.ts é o
│   │                            fetch autenticado; erro traz status e codigo
│   │                            do backend, ex.: pdf_com_senha); espelha o
│   │                            contrato OpenAPI
│   └── supabase/              ← client do Supabase (auth): client.ts (nativo)
│                                e client.web.ts (web)
│
├── theme/                     ← tokens visuais
├── types/                     ← tipos do domínio (espelham o contrato)
└── utils/                     ← competência (MMM-AA), formatadores, confirmar,
                                 casas.ts (espaço pessoal: nomeCasa, ordenarCasas,
                                 casasCompartilhadas, soEspacoPessoal, casaInicial),
                                 importacaoExtrato.ts (regras da revisão: próximo
                                 pendente, pré-preenchimento, forma de pagamento,
                                 textos das sugestões)
```

`NotificationBell` consulta convites internos pendentes e é exibido no
cabeçalho das telas autenticadas. O convite de uma pessoa já cadastrada não
envia e-mail: a aceitação explícita cria `casa_pessoas`.

### Inicialização, sessão e onboarding

- `app/_layout` só monta o `Stack` quando `AuthContext.initializing` é
  `false` **e** `OnboardingContext.initialized` é `true`; até lá a splash
  nativa continua visível.
- `initialized` marca só a **primeira** carga do onboarding. Recargas
  posteriores (ex.: depois do login) usam `loading` e não podem voltar
  `initialized` para `false` — isso desmontava a navegação e devolvia o
  usuário ao login no Android. Detalhes em
  [`lessons-learned/context-init_auth_life-cicle.md`](./lessons-learned/context-init_auth_life-cicle.md).
- A sessão do Supabase persiste entre recargas (F5 na web, reabrir o app no
  Android): `persistSession` + `autoRefreshToken`, gravando em
  `window.localStorage` na web e no `localStorage` do `expo-sqlite` no
  nativo. `detectSessionInUrl` fica desligado; os links do Supabase
  são tratados à mão em `app/index`.
- `AuthContext` restaura a sessão no evento `INITIAL_SESSION` e busca
  `/auth/me`; qualquer 401 do `client.ts` faz `signOut` e volta ao login.
- Na tela `convidado`, a sessão local é encerrada antes de definir a senha
  e aceitar o convite, para não misturar o convidado com uma sessão já
  aberta no aparelho.
- **Espaço pessoal (Casa Pessoal):** cada pessoa com login tem uma Casa
  com `pessoal = true` (backend cria; `GET /dashboard` devolve a marca).
  Na tela é sempre "Pessoal" / "espaço pessoal", nunca "casa": use
  `src/utils/casas.ts` (`nomeCasa`, `ordenarCasas` com Pessoal primeiro,
  `casasCompartilhadas` para Mais → Casas e visibilidade de cartões,
  `soEspacoPessoal` para esconder "Lançar em"/"Pertence a", `casaInicial`
  para a casa que já vem escolhida). Formulários: rótulo "Lançar em",
  sem "Quem gastou" no espaço pessoal. Especificação no workspace:
  `docs/planos/casa-pessoal-nucleo.md`.
- `mais/casas/nova` só chama `createCasa`. O front não chama mais
  `vincularPessoa` depois de criar a casa: essa chamada quebrava o fluxo de
  usuário novo.

### Recuperação de senha e e-mail da pessoa

A recuperação de senha é feita pelo Supabase Auth. O link enviado para
`auth.users.email` abre `redefinir-senha`, que atualiza a senha da conta.

Quando uma pessoa já cadastrada no sistema recebe um e-mail pela primeira vez,
o endereço deve ser atualizado nos dois registros:

- `auth.users.email`, usando o usuário Supabase vinculado;
- `pessoas.email`, usando a pessoa correspondente.

O vínculo continua sendo `pessoas.supabase_user_id`; alterar o e-mail não cria
uma nova pessoa. Manter os dois e-mails iguais é necessário para recuperação
de senha, convites internos e exibição dos membros da casa.

## Regras que valem no repo todo

- **Todo acesso a dados passa por `services/api`** — componente nunca
  chama fetch direto; `client.ts` injeta o token.
- **Contrato manda**: tipos e services seguem o OpenAPI do backend
  (`se-controle-backend/openapi.yml`); mudanças chegam via
  handoffs (`se-controle-backend/docs/handoff-frontend-*.md`).
- **`components/ui` não conhece negócio**; o que conhece domínio vive em
  `components/domain`.
- **Competência** é `MMM-AA` em português (JAN..DEZ) — helpers em
  `utils/competencia.ts`; a competência default de um lançamento deriva
  da DATA escolhida, não de hoje.
- **Texto para o usuário diz "Tenência"**; identificadores técnicos seguem
  "se-controle" (ver tabela no topo).
- **`X-App-Suporta`** (em `client.ts`) diz ao back o que este app entende
  (`conciliacao-multipla`, `carteira` etc.); sem a capacidade, o back responde
  no formato antigo, para a APK antiga não quebrar.
- **`Idempotency-Key`**: cada POST de lançamento manda um UUID
  (`ChaveDeEnvio`, em `utils/chaveDeEnvio.ts`), o mesmo enquanto o conteúdo
  não muda e outro quando a pessoa muda os dados; se a resposta se perder e
  ela salvar de novo, o back devolve o lançamento já gravado.
- **Manutenção parcial**: o app confere `GET /health/manutencao` ao abrir,
  ao voltar o foco e, durante a manutenção, de minuto em minuto; uma gravação
  recusada com `codigo: "manutencao"` também liga a faixa
  (`AvisoDeManutencao`).

## Testes e desenvolvimento

- **TDD é a prática preferencial para código novo e mudanças relevantes**:
  escrever um teste que expresse o comportamento esperado, implementar a
  menor mudança necessária e refatorar mantendo os testes passando.
- **Jest** é o runner padrão para testes unitários.
- Testes unitários devem priorizar regras de domínio, utils, hooks e
  componentes com comportamento observável, usando dependências externas
  isoladas por mocks ou fakes.
- Testes de integração devem validar a interação entre tela, services/api e
  contrato da API quando esse comportamento não puder ser coberto de forma
  confiável por um teste unitário.
- O código legado será coberto progressivamente, começando por regras
  financeiras e fluxos alterados. A ausência atual de testes não deve impedir
  melhorias incrementais.
- Toda correção de bug deve incluir um teste de regressão sempre que o
  comportamento puder ser reproduzido automaticamente.
- Uma mudança só deve ser considerada concluída quando os testes direcionados
  passarem; o conjunto completo deve ser executado quando a alteração afetar
  contratos ou infraestrutura compartilhada.
- **CI** (`.github/workflows/ci.yml`): `npm ci`, `tsc --noEmit` e `npm test`
  a cada PR e push para `develop` e `main`. O `expo-env.d.ts` fica fora do
  git (é gerado pelo `expo start`); o CI o gera antes do `tsc`.
- Testes de `src/utils` importam código por caminho **relativo**: o Jest
  deste repo não resolve o alias `@/` (imports só de tipo funcionam).
- Rotas tipadas: depois de mover ou renomear pastas em `app/`, o
  `.expo/types/router.d.ts` local pode ficar desatualizado (erros de `Href`
  no editor). Apague-o e suba o `npm run web` de novo.

## Ambientes e variáveis

Variáveis lidas pelo bundle (modelo em `.env.example`):

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_API_URL` | URL do backend |
| `EXPO_PUBLIC_SUPABASE_URL` | projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_API_KEY` | anon key do Supabase |
| `EXPO_PUBLIC_APP_ENV` | `desenvolvimento`, `tcc` ou `homologacao` exibem o `EnvironmentBanner` (rótulo em `src/utils/ambiente.ts`); `producao` ou ausente, não |

`REACT_APP_*` não é consumida pelo app. Os valores ficam em `.env.dev`,
`.env.tcc` e `.env.prod` (fora do git; modelo em `.env.example`). Os
scripts do `package.json` desligam o dotenv do Expo (`EXPO_NO_DOTENV=1`) e
carregam o arquivo explicitamente com `dotenv-cli`, para não haver mistura
de ambientes. **Sem sufixo = DEV local**; TCC e produção são sempre
explícitos:

| Script | Ambiente | O que faz |
|---|---|---|
| `start`, `web`, `android`, `ios`, `eas:dev` | dev (`.env.dev`) | dev server / `expo run:*` |
| `start:tcc`, `web:tcc`, `android:tcc`, `ios:tcc` | tcc (`.env.tcc`) | dev server |
| `start:prod`, `web:prod`, `ios:prod` | prod (`.env.prod`) | dev server |
| `build:web:dev`, `build:web:tcc`, `build:web:prod` | conforme sufixo | `expo export -p web` local (a Vercel usa as próprias variáveis) |
| `android:create:<amb>`, `android:assemble:<amb>`, `android:install:<amb>` | `prod`, `tcc` ou `dev` | APK release do flavor (ver Android abaixo) |
| `android:distribute -- <amb> <grupo>` | conforme argumento | Firebase App Distribution |
| `version:bump` | — | sobe versão/versionCode no `app.json` |

DEV local, TCC e produção têm variáveis públicas e backends separados. O
DEV usa backend e Supabase locais (`back`: `npm run dev`). O plano de
ambientes completo fica no repositório `se-controle-workspace`
(`docs/planos/estrategia-ambientes-e-roadmap-baseline-tcc.md`).

## Branches

Fluxo: `feature/*` (a partir de `develop`) → PR para `develop` → validação
no DEV local → PR `develop` → `main` (produção), seguindo o checklist de
release do plano de ambientes. O PR `develop → main` usa **merge commit**
(não squash), para as duas branches não divergirem. Depois de cada
release, `develop` é alinhada com `main` por fast-forward.

A branch `hml` corresponde ao ambiente que será convertido em **TCC**
(branch `tcc`). Ela deixa de receber features e passa a receber só `main`,
até a baseline do TCC.

## Deploy e distribuição

### Web (Vercel) e PWA

- Raiz do projeto: `front`; build `npx expo export -p web`; saída `dist`
  (`vercel.json`).
- Há um projeto Vercel para prod e outro para o TCC (antiga hml). As
  variáveis `EXPO_PUBLIC_*` de cada um ficam nas **Environment Variables
  do projeto na Vercel**, com os mesmos valores do `.env.prod` / `.env.tcc`
  locais. (A Vercel do TCC ainda usa `EXPO_PUBLIC_APP_ENV=homologacao`
  até a conversão HML → TCC.) Os arquivos `.env.*` não vão para o git, então a Vercel não os
  enxerga; o `vercel.json` não define variáveis.
- **Splash da web** (`src/utils/splashWeb.ts`): o `+html.tsx` traz o bloco `#splash-web` (creme e
  `public/splash.png`, o logo da splash da APK com fundo transparente), visível assim que o HTML chega, fora
  do `#root`. Sai no mesmo ponto em que a APK esconde a splash nativa (`app/_layout.tsx`), mas só depois de
  2 s na tela, contados do primeiro quadro em que ela foi desenhada (`data-visivel-desde`, gravado pelo
  script do HTML), sem somar espera quando o carregamento passa disso, com esmaecer de 300 ms.
  Se o app nunca ficar pronto, um script no próprio HTML a remove depois de 15 s.
- O app é instalável como PWA: `public/manifest.json` (nome "Tenência",
  `display: standalone`, cor `#FDF6EF`) e as metas de `app/+html.tsx`
  (incluindo `apple-mobile-web-app-*` para "Adicionar à Tela de Início"
  no iPhone).
- **Instalar no iPhone** (`src/utils/instalarNoIphone.ts`, `components/domain/InstalarNoIphone.tsx`):
  no iPhone ou iPad pelo navegador (iPad também pelo UA "Macintosh" com toque), o Dashboard mostra o
  cartão "Use o Tenência como app", com "Como instalar", "Agora não" (some por 30 dias) e "Não mostrar
  mais"; a escolha fica no `localStorage` (`tenencia:instalar-no-iphone`). Aberto pelo ícone
  (`navigator.standalone` ou `display-mode: standalone`), o `getMe` manda `X-App-Instalado: iphone|ipad`
  e o back guarda o dia; o cartão some naquele tipo de aparelho enquanto esse dia tiver menos de 60
  dias. A Ajuda tem o item fixo "Instalar no iPhone".
- Ícones web/PWA ficam em `public/` (`favicon.png`, `apple-touch-icon.png`,
  `pwa-192.png`, `pwa-512.png`); os originais centralizados estão em
  `assets/images/`.
- Logos dos templates de e-mail (Supabase Auth) ficam em
  `public/assets/brand/` e são servidos pela própria URL do app.

### Android

O projeto nativo `android/` **é versionado** e é a fonte do build de
release: o APK sai do Gradle local, não do EAS nem de `expo prebuild`.
Ele carrega configuração que o `app.json` sozinho não gera (plugins Gradle
do Firebase e App Distribution, assinatura).

- **Um app por ambiente (*product flavors*)**, instaláveis lado a lado
  no mesmo aparelho:

  | Flavor | `applicationId` | Nome no aparelho | Env | Firebase |
  |---|---|---|---|---|
  | `prod` | `com.ericasugui.secontrole` | Tenência | `.env.prod` | projeto de produção |
  | `tcc` | `com.ericasugui.secontrole.tcc` | Tenência TCC | `.env.tcc` | projeto `tenencia-tcc` |
  | `dev` | `com.ericasugui.secontrole.dev` | Tenência DEV | `.env.dev` | projeto de produção (junto com `prod`) |

  Cada flavor tem o próprio `google-services.json` em
  `android/app/src/<flavor>/` e o próprio nome em
  `src/<flavor>/res/values/strings.xml` (o `prod` usa o de `src/main`). O
  `namespace` (pacote Kotlin) continua `com.ericasugui.secontrole` em
  todos. Só o flavor `dev` aceita `http://` no release (`src/dev/AndroidManifest.xml`),
  para o APK falar com backend e Supabase locais pelo IP da máquina. As
  variantes de debug estão listadas em `debuggableVariants` no
  `react { }` do Gradle; sem isso, o bundle seria embutido no debug.
- **Versão — fonte única no `app.json`**: `expo.version` (versionName) e
  `expo.android.versionCode`. O `android/app/build.gradle` lê esses dois
  valores do `app.json`, e o script de distribuição também; não edite
  versão no Gradle. Para subir:

  ```bash
  npm run version:bump              # só versionCode +1 (novo build da mesma versão)
  npm run version:bump -- patch     # 1.0.0 → 1.0.1 e versionCode +1 (também minor | major)
  ```

  O `versionCode` precisa subir a cada APK distribuído: o Android não
  instala por cima um APK com `versionCode` igual ou menor.
- **Aviso de versão nova** (a partir da 1.2.0): depois de distribuir, publicar no Remote Config o
  parâmetro `android_versao_publicada`, com condição por app (`prod` e `dev`), no formato
  `{"versao":"1.2.0","versao_codigo":3,"url":"https://..."}`; o script de distribuição imprime a
  linha pronta. O app compara com o próprio `versionCode`; no PROD consulta no máximo de hora em
  hora. Sem o parâmetro, não há aviso. O TCC não consulta. APKs anteriores à 1.2.0 não avisam.
- **Tag por APK de PROD:** o `android:distribute` marca o commit com `apk-vX.Y.Z` e envia a tag (desde a
  1.8.0). Exige a árvore sem alteração nos arquivos versionados e recusa versão com tag já existente.
- **Versão mínima obrigatória** (a partir da APK 1.9.0, versionCode 10, a primeira com `AtualizacaoObrigatoria`): o campo opcional
  `"versao_codigo_minima": N` no mesmo JSON faz a APK com `versionCode` menor que N abrir só a tela "Atualize o
  Tenência para continuar", sem o login. Tirar o campo desfaz. A mínima acima de `versao_codigo` é ignorada. Na
  web, o equivalente é `GERACAO_WEB` (`src/utils/versaoWeb.ts`), publicada na `<meta name="tenencia-geracao">` do
  `index.html`: somar 1 só numa release que quebra a aba antiga. Plano: se-controle-workspace,
  `docs/planos/versao-minima.md`.
- **Compartilhar para o Tenência** (desde a APK 1.8.0): o filtro de intent está escrito à mão em
  `android/app/src/main/AndroidManifest.xml` (versionado; não rodar o prebuild sem revisar o diff) e
  abre `mais/receber-arquivo`, que pergunta se o arquivo é extrato ou fatura (vai para a importação)
  ou comprovante (vai para a caixa de entrada); só arquivos, não texto nem link.
- Assinatura release: keystore e senhas vêm das propriedades Gradle
  `TENENCIA_UPLOAD_STORE_FILE`, `TENENCIA_UPLOAD_STORE_PASSWORD`,
  `TENENCIA_UPLOAD_KEY_ALIAS` e `TENENCIA_UPLOAD_KEY_PASSWORD`
  (fora do git).
- Ícones e splash nativos ficam gerados em `android/app/src/main/res`.
  Mudar ícone/splash no `app.json` ou em `assets/images/` não chega ao APK
  sozinho. **Só quando mexer em ícone ou splash**, regenerar com o prebuild
  e revisar o diff antes de commitar:

  ```bash
  npx expo prebuild --platform android --no-install   # sem --clean
  git status
  git diff android/
  ```

  Commitar apenas ícones, splash e recursos (`res/mipmap-*`, `drawable*`,
  `values*`). Se o prebuild tiver alterado ajustes manuais — assinatura,
  `productFlavors`/`debuggableVariants`, blocos `firebaseAppDistribution`
  ou a leitura de versão no `android/app/build.gradle`, ou ainda recriado
  `android/app/google-services.json` (que agora fica por flavor) —
  descartar essa parte
  (`git checkout -- android/app/build.gradle` ou `git restore -p`).
  Gerar um APK e conferir o ícone no aparelho antes de distribuir.
  Fora isso, o prebuild não faz parte do fluxo de release.
- Firebase: `@react-native-firebase/app`, `crashlytics` e
  `remote-config` (o Analytics saiu na 1.2.0). O Gradle lê o `google-services.json` de
  `android/app/src/<flavor>/`. O da raiz (`front/google-services.json`,
  referenciado pelo `app.json`) só é usado pelo prebuild e deve ser igual
  ao de `src/prod/`.

  **Coleta automática do Crashlytics desligada** (`front/firebase.json`). Só religar com política de privacidade e escolha da pessoa
  (achado A1 da investigação de LGPD). Vale a partir da APK 1.1.0.

  O Remote Config é por **projeto** Firebase. A divisão é:

  | Projeto | Apps | Remote Config |
  |---|---|---|
  | Produção (`tenencia-b28c9`) | `prod` e `dev` | Compartilhado, **com condição por app** em cada parâmetro: liga primeiro no DEV, depois para parte dos testadores de PROD, e então para todos |
  | `tenencia-tcc` | só `tcc` | Não usado. O TCC é acadêmico e congelado, isolado de qualquer configuração |

  Por isso o `google-services.json` de `src/dev/` é do projeto de
  produção, e o de `src/tcc/` é do `tenencia-tcc`. **Cada arquivo contém
  só o app do próprio flavor.** O console do Firebase baixa um arquivo com
  todos os apps do projeto. Ao atualizar um deles, remova as entradas
  (`client`) dos outros packages, para nenhum flavor carregar
  configuração de outro ambiente.
- Build release local, por ambiente (`prod`, `tcc` ou `dev`):

  ```bash
  npm run version:bump              # (ou -- patch/minor/major)
  npm run android:create:prod       # gera o bundle JS e os assets
  npm run android:assemble:prod     # gera android/app/build/outputs/apk/prod/release/app-prod-release.apk
  npm run android:install:prod      # instala o APK no aparelho via adb
  ```

  Para TCC e DEV, troque o sufixo (`:tcc`, `:dev`). O APK `dev` aponta
  para o `.env.dev`. Para usar no celular, o `EXPO_PUBLIC_API_URL` e o
  `EXPO_PUBLIC_SUPABASE_URL` precisam usar o IP da máquina na rede, não
  `localhost`. No dia a dia, prefira o dev client (`npm run android`, que
  roda a variante `devDebug`).

  O flavor `dev` é o **app de pré-produção** no aparelho: serve ao DEV
  local e, quando existir, ao HML na nuvem (sob demanda). O que muda é só
  o arquivo de ambiente do build (`.env.dev` ou um futuro `.env.hml`). Não
  há flavor `hml`: o flavor define o app (package, nome, Firebase), e o
  arquivo de ambiente define o backend.
- Distribuição para testadores via **Firebase App Distribution**:

  ```bash
  npm run android:distribute -- prod vip                    # ou: prod open
  npm run android:distribute -- prod vip "Corrige o login"  # notas extras opcionais
  npm run android:distribute -- tcc tcc
  npm run android:distribute -- dev dev
  ```

  `scripts/firebase/distribute-android.sh` lê o App ID do Firebase no
  `google-services.json` do flavor e só aceita combinações coerentes
  (`prod`→`tenencia-vip`/`tenencia-open`, `tcc`→`tenencia-tcc`,
  `dev`→`tenencia-dev`). Um APK de TCC nunca vai para os testadores VIP.
  As release notes são montadas a partir da versão do `app.json`. Exige
  `firebase login` feito antes (o `firebase-tools` está nas
  devDependencies).
- `eas.json` e `npm run eas:prod` existem, mas não são o caminho usado
  para lançamentos.

### iOS

Ainda não há build nativo iOS (`/ios` é ignorado). No iPhone o app é usado
como PWA pela web.

**Testar o DEV local no iPhone** (Safari, mesma rede Wi-Fi do computador):

1. Descobrir o IP do computador na rede: `ipconfig | grep IPv4` (no Git Bash).
2. Com back e Supabase locais rodando, subir o web apontando para esse IP, em
   vez de `localhost` (que no iPhone é o próprio iPhone). As variáveis do
   shell valem sobre as do `.env.dev`:

   ```bash
   IP=192.168.68.100   # o IP do passo 1
   EXPO_PUBLIC_API_URL=http://$IP:3000 EXPO_PUBLIC_SUPABASE_URL=http://$IP:54321 npm run web
   ```

3. No Safari do iPhone: `http://<IP>:8081`. Entrar de novo (a sessão é por
   endereço). Para conferir se o back responde: `http://<IP>:3000/casas`
   deve devolver um erro de autenticação em JSON.

Se não abrir, quase sempre é o firewall do Windows bloqueando o Node nas
redes privadas (liberar em "Permitir um app pelo Firewall") ou o IP que
mudou. Dá para "Adicionar à Tela de Início" a partir daí, mas por `http`
não há service worker; para conferir telas, o Safari basta.
