# Aprendizado técnico: campo de data no Safari do iPhone

**Projeto:** Tenência  
**Área:** Web / PWA no iPhone  
**Componente:** `src/components/ui/DatePickerField.tsx`  
**Data:** 10/12/2026, testado num iPhone SE (3ª geração)

## 1. O que aconteceu

No web o campo de data é um `<input type="date">`. No Safari do iPhone ele se
comportou diferente do Chrome do computador, de três jeitos:

- **Largura:** com a aparência nativa, o Safari impõe uma largura mínima
  própria e ignora `width: 100%`. Na tela pequena do iPhone SE, o campo invadia
  a competência ao lado.
- **Fonte e alinhamento:** a data saía serifada e centralizada. A fonte vinha de
  `font-family: inherit`, mas o `body` da página não define fonte nenhuma.
- **Formato:** o Safari mostra "10 de dez. de 2026", e o Chrome do computador
  mostra "10/12/2026". O formato é do navegador e não há CSS que o mude.

## 2. O que resolveu

- `-webkit-appearance: none` e `appearance: none`, com `display: block`: o
  campo passa a respeitar a largura da coluna.
- Fonte do sistema explícita no campo, em vez de `inherit`.
- `.campo-data::-webkit-date-and-time-value { text-align: left; margin: 0 }`
  no CSS global (`app/+html.tsx`). Pseudo-elemento não dá para pôr em estilo
  inline.
- **Formato:** em tela de toque (`(pointer: coarse)`), o app escreve a data em
  DD/MM/AAAA e deixa o `<input>` com `opacity: 0` por cima. O toque continua
  abrindo o seletor nativo. No computador o input continua visível, porque lá
  se digita a data.
- **Altura:** ao tirar a aparência nativa, a altura passou a depender de cada
  navegador (o Chrome do computador tem o ícone de calendário). A data e a
  competência ao lado usam a mesma altura fixa, `alturaCampo` do tema.

## 3. Cuidados

- O modo de toque é decidido num `useEffect`, depois de montar. O web sai como
  `static`, e no build não há `window`: decidir na renderização faria a página
  gerada e a montada ficarem diferentes.
- O input invisível tem fonte 16. Abaixo disso, o Safari do iPhone dá zoom na
  página ao tocar no campo.
- O CSS do `app/+html.tsx` só se atualiza ao reiniciar o servidor do web.
- Para testar no iPhone com o DEV local, ver `docs/architecture.md`, seção iOS.
