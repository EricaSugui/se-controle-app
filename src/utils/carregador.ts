/**
 * Controla a carga de uma tela que recarrega a cada foco, sem apagar o que já
 * está à vista: o "carregando" só aparece quando a busca muda (outro mês, outro
 * eixo) ou quando não há dado bom na tela. A busca é identificada pela própria
 * função: quem chama a memoriza com os filtros como dependências.
 */
export type Carga<T> = { dados: T | null; carregando: boolean; erro: string | null };

export const CARGA_INICIAL = { dados: null, carregando: true, erro: null };

export function criarCarregador<T>(mudar: (atualizar: (atual: Carga<T>) => Carga<T>) => void) {
  let naTela: (() => Promise<T>) | null = null;
  let ultimoPedido = 0;

  return async function carregar(buscar: () => Promise<T>): Promise<void> {
    const pedido = ++ultimoPedido;
    const mesmaBusca = naTela === buscar;
    mudar((atual) => ({ ...atual, carregando: mesmaBusca ? atual.carregando : true, erro: null }));
    try {
      const dados = await buscar();
      // resposta atrasada de um filtro que já foi trocado não vale
      if (pedido !== ultimoPedido) return;
      naTela = buscar;
      mudar(() => ({ dados, carregando: false, erro: null }));
    } catch (e) {
      if (pedido !== ultimoPedido) return;
      naTela = null;
      mudar((atual) => ({ ...atual, carregando: false, erro: (e as Error).message }));
    }
  };
}
