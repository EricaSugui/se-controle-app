import { agruparPorCasa, textoDoEnvio } from './comprovantes';
import { describe, expect, it } from '@jest/globals';
import {
  bytesDoBase64,
  dadosDaNota,
  caminhoDaExportacao,
  comQuantidade,
  dadosParaApi,
  deslocarCompetencia,
  detalheDoComprovante,
  erroDoPeriodo,
  legendaDaDespesa,
  primeiro,
  selosDaCaixa,
  selosDeLeitura,
  linhasDaSugestao,
  periodosRapidos,
  preValoresDeNota,
  tamanhoCabe,
  temDadosDaNota,
  textoDaCandidata,
  textoTamanho,
  tituloDoComprovante,
} from './comprovantes';
import type { Comprovante } from '../types';

const nbsp = (t: string) => t.replace(/ /g, ' ');

const base: Comprovante = {
  id: 1, casa_id: 1, enviado_por_id: 2, compra_id: null, nome_original: 'nota-padaria.jpg', tipo_conteudo: 'image/jpeg',
  tamanho_bytes: 850 * 1024, sha256: 'a'.repeat(64), ativo: true, created_at: '2026-11-25T10:00:00Z', visibilidade: 'privado', privado_de_outro: false, sou_dono: true, pode_editar: true,
};

describe('comprovantes', () => {
  it('título: estabelecimento, senão nome do arquivo, senão um genérico', () => {
    expect(tituloDoComprovante({ ...base, estabelecimento: 'Padaria Sol' })).toBe('Padaria Sol');
    expect(tituloDoComprovante(base)).toBe('nota-padaria.jpg');
    expect(tituloDoComprovante({ ...base, nome_original: null })).toBe('Foto do comprovante');
    expect(tituloDoComprovante({ ...base, nome_original: null, tipo_conteudo: 'application/pdf' })).toBe('Comprovante em PDF');
  });

  it('tamanho legível e o limite de 10 MB', () => {
    expect(textoTamanho(850 * 1024)).toBe('850 KB');
    expect(textoTamanho(10)).toBe('1 KB');
    expect(nbsp(textoTamanho(2.4 * 1024 * 1024))).toBe('2,4 MB');
    expect(tamanhoCabe(10 * 1024 * 1024)).toBe(true);
    expect(tamanhoCabe(10 * 1024 * 1024 + 1)).toBe(false);
  });

  it('detalhe da lista: só o que existe', () => {
    expect(detalheDoComprovante({ data_documento: null, valor: null, moeda: null, tamanho_bytes: 2048 })).toBe('2 KB');
    expect(nbsp(detalheDoComprovante({ data_documento: '2026-11-25', valor: 45.9, moeda: 'BRL', tamanho_bytes: 2048 }))).toBe('25/11/2026 · R$ 45,90 · 2 KB');
    expect(nbsp(detalheDoComprovante({ data_documento: null, valor: 20, moeda: 'USD', tamanho_bytes: 2048 }))).toBe('US$ 20,00 · 2 KB');
  });

  it('selos de pendência: sem despesa e leitura a conferir; sem pendência, nenhum', () => {
    const solto = { pode_editar: true, leitura_a_conferir: false };
    const aConferir = { pode_editar: true, leitura_a_conferir: true };
    const deOutro = { pode_editar: false, leitura_a_conferir: true };
    expect(selosDaCaixa(null)).toEqual([]);
    expect(selosDaCaixa([])).toEqual([]);
    expect(selosDaCaixa([solto, aConferir, deOutro])).toEqual([
      { texto: '3 sem despesa', tom: 'neutro' },
      { texto: '1 a conferir', tom: 'atencao' },
    ]);
    expect(selosDeLeitura([solto])).toEqual([]);
    expect(selosDeLeitura([aConferir, aConferir])).toEqual([{ texto: '2 a conferir', tom: 'atencao' }]);
  });

  it('quantidade no título, inclusive zero; carregando, sem número', () => {
    expect(comQuantidade('Arquivados', 3)).toBe('Arquivados (3)');
    expect(comQuantidade('Arquivados', 0)).toBe('Arquivados (0)');
    expect(comQuantidade('Arquivados', undefined)).toBe('Arquivados');
  });

  it('o que acabou de ser ligado vem primeiro; o resto mantém a ordem', () => {
    const lista = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(primeiro(lista, 3).map((i) => i.id)).toEqual([3, 1, 2]);
    expect(primeiro(lista, null).map((i) => i.id)).toEqual([1, 2, 3]);
  });

  it('legenda da despesa ligada', () => {
    expect(legendaDaDespesa({ despesa_descricao: 'Mercado', despesa_data: '2026-11-29' })).toBe('Mercado · 29/11/2026');
    expect(legendaDaDespesa({ despesa_descricao: null, despesa_data: null })).toBe('Despesa');
  });

  it('linhas da sugestão: só as preenchidas', () => {
    expect(linhasDaSugestao(base)).toEqual([]);
    const linhas = linhasDaSugestao({ ...base, estabelecimento: 'Padaria Sol', documento_emitente: '12345678000190', observacao: 'pão' });
    expect(linhas.map((l) => l.rotulo)).toEqual(['Estabelecimento', 'Observação']); // o CPF/CNPJ não aparece mais
  });

  it('tamanho do base64 sem decodificar', () => {
    expect(bytesDoBase64(Buffer.from('abcdef').toString('base64'))).toBe(6);
    expect(bytesDoBase64(Buffer.from('abcde').toString('base64'))).toBe(5);
    expect(bytesDoBase64(Buffer.from('abcd').toString('base64'))).toBe(4);
  });
});

describe('deslocarCompetencia', () => {
  it('anda para trás e para a frente, virando o ano', () => {
    expect(deslocarCompetencia('NOV-26', -1)).toBe('OUT-26');
    expect(deslocarCompetencia('JAN-27', -1)).toBe('DEZ-26');
    expect(deslocarCompetencia('DEZ-26', 1)).toBe('JAN-27');
    expect(deslocarCompetencia('MAR-26', -14)).toBe('JAN-25');
    expect(deslocarCompetencia('lixo', 1)).toBe('lixo');
  });
});

describe('dados da nota (formulário)', () => {
  it('parte do que está guardado; o CPF/CNPJ não faz parte do formulário', () => {
    expect(dadosDaNota(base)).toEqual({ estabelecimento: '', dataDocumento: '', valor: null, moeda: 'BRL', observacao: '' });
    const comCnpjGuardado: Comprovante = { ...base, estabelecimento: 'Padaria', documento_emitente: '12345678000190', data_documento: '2026-11-25', valor: 45.9, moeda: 'USD', observacao: 'pão' };
    const d = dadosDaNota(comCnpjGuardado);
    expect(d).toEqual({ estabelecimento: 'Padaria', dataDocumento: '2026-11-25', valor: 45.9, moeda: 'USD', observacao: 'pão' });
  });

  it('corpo do PUT: tudo explícito, vazio limpa, moeda só com valor; o CPF/CNPJ guardado não é mexido', () => {
    const vazio = { estabelecimento: '', dataDocumento: '', valor: null, moeda: 'USD' as const, observacao: '  ' };
    expect(dadosParaApi(vazio)).toEqual({ estabelecimento: null, data_documento: null, valor: null, moeda: null, observacao: null });
    expect(dadosParaApi({ ...vazio, estabelecimento: ' Padaria ', valor: 20, dataDocumento: '2026-11-25' })).toEqual({
      estabelecimento: 'Padaria', data_documento: '2026-11-25', valor: 20, moeda: 'USD', observacao: null,
    });
    expect(dadosParaApi(vazio)).not.toHaveProperty('documento_emitente');
  });

  it('sabe se a nota já tem algum dado', () => {
    expect(temDadosDaNota(base)).toBe(false);
    expect(temDadosDaNota({ ...base, valor: 10 })).toBe(true);
  });
});

describe('preValoresDeNota (C2)', () => {
  it('nota em reais: abre com o valor, a data e o estabelecimento, à vista', () => {
    expect(preValoresDeNota({ data: '2026-11-25', descricao: 'Padaria Sol', valor_parcela: 45.9 }, 7, '2026-11-30')).toEqual({
      valorParcela: 45.9, data: '2026-11-25', descricao: 'Padaria Sol', casaId: 7, totalParcelas: '1',
    });
  });

  it('sem data vale hoje; sem estabelecimento, descrição vazia', () => {
    expect(preValoresDeNota({ data: null, descricao: null, valor_parcela: 10 }, 7, '2026-11-30')).toMatchObject({ data: '2026-11-30', descricao: '' });
  });

  it('nota em dólar: moeda e valor original, conversão estimada e o valor em reais fica para a cotação', () => {
    expect(preValoresDeNota({ data: '2026-11-25', descricao: 'Anthropic', moeda_original: 'USD', valor_original: 20 }, 7, '2026-11-30')).toEqual({
      valorParcela: null, data: '2026-11-25', descricao: 'Anthropic', casaId: 7, totalParcelas: '1',
      moedaOriginal: 'USD', valorOriginal: 20, conversao: 'estimada', conversaoFonte: null,
    });
  });
});

describe('textoDaCandidata (C2)', () => {
  const candidata = { id: 1, data: '2026-11-24', descricao: 'Padaria Sol', categoria_nome: 'Alimentação', valor: 45.9, moeda_original: null, valor_original: null, total_parcelas: 1, ja_tem_comprovante: false, dias_de_diferenca: 1, mesmo_estabelecimento: true } as const;

  it('descrição, data, valor e a diferença de dias', () => {
    expect(nbsp(textoDaCandidata(candidata))).toBe('Padaria Sol · 24/11/2026 · R$ 45,90 · 1 dia de diferença');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: 0 })).toContain('mesma data');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: 3 })).toContain('3 dias de diferença');
    expect(textoDaCandidata({ ...candidata, dias_de_diferenca: null })).not.toContain('diferença');
  });

  it('avisa quando já tem comprovante; em dólar mostra os dois valores; sem descrição usa a categoria', () => {
    expect(textoDaCandidata({ ...candidata, ja_tem_comprovante: true })).toContain('já tem comprovante');
    expect(nbsp(textoDaCandidata({ ...candidata, moeda_original: 'USD', valor_original: 20, valor: 112.4 }))).toContain('US$ 20,00 (R$ 112,40)');
    expect(textoDaCandidata({ ...candidata, descricao: null })).toMatch(/^Alimentação/);
  });
});

describe('pacote para o contador (C3)', () => {
  it('atalhos de período, virando o ano e com fevereiro bissexto', () => {
    expect(periodosRapidos('2026-11-30')).toEqual([
      { rotulo: 'Este mês', de: '2026-11-01', ate: '2026-11-30' },
      { rotulo: 'Mês passado', de: '2026-10-01', ate: '2026-10-31' },
      { rotulo: 'Este ano', de: '2026-01-01', ate: '2026-12-31' },
      { rotulo: 'Ano passado', de: '2025-01-01', ate: '2025-12-31' },
    ]);
    expect(periodosRapidos('2027-01-15')[1]).toEqual({ rotulo: 'Mês passado', de: '2026-12-01', ate: '2026-12-31' });
    expect(periodosRapidos('2028-03-10')[1].ate).toBe('2028-02-29');
  });

  it('período: as duas datas e na ordem', () => {
    expect(erroDoPeriodo('2026-01-01', '2026-12-31')).toBeNull();
    expect(erroDoPeriodo('2026-01-01', '2026-01-01')).toBeNull();
    expect(erroDoPeriodo('', '2026-12-31')).toMatch(/Escolha/);
    expect(erroDoPeriodo('2026-12-31', '2026-01-01')).toMatch(/depois/);
  });

  it('caminho da exportação', () => {
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31')).toBe('/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31');
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31', true)).toBe('/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31&arquivados=true');
    expect(caminhoDaExportacao(7, '2026-01-01', '2026-12-31', false, ['Médico', 'Doações'], true)).toBe(
      '/comprovantes/exportacao?casa_id=7&de=2026-01-01&ate=2026-12-31&etiquetas=M%C3%A9dico%2CDoa%C3%A7%C3%B5es&pastas=true'
    );
  });
});

describe('meus comprovantes e envio', () => {
  it('o aviso do envio diz quem vê', () => {
    expect(textoDoEnvio('privado')).toContain('Por padrão só você vê, e dá para apagar para sempre.');
    expect(textoDoEnvio('casa')).toContain('as pessoas da casa também veem');
  });

  it('agrupa por casa, com as de onde a pessoa saiu no fim', () => {
    const c = (id: number, casa_id: number, casa_nome: string, sou_membro: boolean) => ({ id, casa_id, casa_nome, sou_membro }) as any;
    const grupos = agruparPorCasa([c(1, 5, 'Antiga', false), c(2, 7, 'Zona', true), c(3, 5, 'Antiga', false)]);
    expect(grupos.map((g) => [g.nome, g.souMembro, g.comprovantes.length])).toEqual([['Zona', true, 1], ['Antiga', false, 2]]);
  });
});
