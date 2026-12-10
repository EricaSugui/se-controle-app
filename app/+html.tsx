import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { cores, raio } from '@/src/theme/tokens';
import { GERACAO_WEB } from '@/src/utils/versaoWeb';

// Shell HTML do web. Sem este arquivo o expo-router usa um default que
// serve `lang="en"` num app todo em português.
//
// O <title> NÃO mora aqui: o expo-router renderiza um <title data-rh> do
// react-helmet antes de qualquer coisa que este head declare, e com dois
// <title> o browser usa o primeiro. O título vem do <Head> no layout raiz.

// O RNW já dá tabIndex=0 a todo Pressable e não reseta `outline`, então o
// foco de teclado sempre funcionou; o que faltava era um anel desenhado no
// lugar do padrão de cada browser. `:focus-visible` só dispara em navegação
// por teclado — clique de mouse continua sem anel.
const estilos = `
:focus-visible {
  outline: 2px solid ${cores.primaria};
  outline-offset: 2px;
  border-radius: ${raio.md}px;
}

/* Campo de data (DatePickerField): o Safari do iPhone centraliza a data e
   deixa o miolo com largura própria; à esquerda, como os outros campos. */
.campo-data::-webkit-date-and-time-value {
  text-align: left;
  margin: 0;
}
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        {/* Identidade e instalação PWA */}
        <meta name="theme-color" content="#FDF6EF" />
        <meta name="application-name" content="Tenência" />
        {/* Versão mínima: a aba aberta com geração menor que esta precisa recarregar (AtualizacaoObrigatoria) */}
        <meta name="tenencia-geracao" content={String(GERACAO_WEB)} />

        {/* Instalação na tela inicial do iPhone */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Tenência" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        {/* Parity com native para o ScrollView raiz — vem do expo-router. */}
        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: estilos }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
