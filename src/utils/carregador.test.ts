import { describe, expect, it } from '@jest/globals';
import { CARGA_INICIAL, Carga, criarCarregador } from './carregador';

function montar() {
  let estado: Carga<string> = CARGA_INICIAL;
  const carregar = criarCarregador<string>((atualizar) => {
    estado = atualizar(estado);
  });
  return { carregar, estado: () => estado };
}

function adiada() {
  let resolver!: (v: string) => void;
  const promessa = new Promise<string>((r) => (resolver = r));
  return { buscar: () => promessa, resolver };
}

describe('criarCarregador', () => {
  it('mantém o dado na tela ao recarregar a mesma busca', async () => {
    const { carregar, estado } = montar();
    const respostas = ['antes', 'depois'];
    const buscar = async () => respostas.shift()!;
    await carregar(buscar);

    const recarga = carregar(buscar);
    expect(estado()).toEqual({ dados: 'antes', carregando: false, erro: null });
    await recarga;
    expect(estado().dados).toBe('depois');
  });

  it('mostra "carregando" quando a busca muda', async () => {
    const { carregar, estado } = montar();
    await carregar(async () => 'novembro');

    const dezembro = adiada();
    const carga = carregar(dezembro.buscar);
    expect(estado().carregando).toBe(true);
    dezembro.resolver('dezembro');
    await carga;
    expect(estado()).toEqual({ dados: 'dezembro', carregando: false, erro: null });
  });

  it('ignora a resposta atrasada de um filtro já trocado', async () => {
    const { carregar, estado } = montar();
    const lenta = adiada();
    const primeira = carregar(lenta.buscar);
    await carregar(async () => 'atual');

    lenta.resolver('velha');
    await primeira;
    expect(estado().dados).toBe('atual');
  });

  it('depois de um erro, a tentativa seguinte volta a mostrar "carregando"', async () => {
    const { carregar, estado } = montar();
    let falhar = false;
    const buscar = async () => {
      if (falhar) throw new Error('sem conexão');
      return 'ok';
    };
    await carregar(buscar);
    falhar = true;
    await carregar(buscar);
    expect(estado().erro).toBe('sem conexão');

    falhar = false;
    const tentativa = carregar(buscar);
    expect(estado()).toMatchObject({ carregando: true, erro: null });
    await tentativa;
    expect(estado().erro).toBeNull();
  });
});
