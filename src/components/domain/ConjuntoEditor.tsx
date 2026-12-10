import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { deleteCompraEmGrupo, getCompra, getCompraEmGrupo, updateCompraEmGrupo } from '@/src/services/api/compras';
import { getCategorias } from '@/src/services/api/categorias';
import { getFormasPagamento } from '@/src/services/api/formasPagamento';
import { getCartoesContas } from '@/src/services/api/cartoesContas';
import { getMembros } from '@/src/services/api/casas';
import { getDashboard } from '@/src/services/api/dashboard';
import { CompraForm, type CompraFormValues } from '@/src/components/domain/CompraForm';
import { MeiosDaCompra } from '@/src/components/domain/MeiosDaCompra';
import { ComprovantesDaDespesa } from '@/src/components/domain/ComprovantesDaDespesa';
import { DedutivelDaDespesa } from '@/src/components/domain/DedutivelDaDespesa';
import type { MarcacaoAtual } from '@/src/components/domain/MarcacaoFiscal';
import { erroDosMeios, meiosParaApi, type MeioRascunho } from '@/src/utils/meiosDaCompra';
import { competenciaAtual } from '@/src/utils/competencia';
import { confirmar, notificar } from '@/src/utils/confirmar';
import { pagadoresParaApi, quemPagaDaCompra } from '@/src/utils/quemPaga';
import { jornadaFiscalAtiva } from '@/src/utils/recursos';
import { useMoedaDaCasa } from '@/src/context/MoedasContext';
import { cores, raio } from '@/src/theme/tokens';
import type { CartaoConta, CasaDashboard, Categoria, CompraEmGrupo, FormaPagamento, MembroCasa } from '@/src/types';

type Props = {
  grupoId: string;
  /** Chamado depois de salvar ou excluir. Quem usa decide: voltar ou fechar o painel. */
  onSalvo: () => void;
};

// A tela do conjunto (compra paga por mais de um meio): os campos comuns valem
// para todas as partes; cada meio tem conta, valor e parcelas. Excluir apaga o
// conjunto. Plano: docs/planos/compra-paga-por-dois-meios.md (workspace).
export function ConjuntoEditor({ grupoId, onSalvo }: Props) {
  const [grupo, setGrupo] = useState<CompraEmGrupo | null>(null);
  const [values, setValues] = useState<CompraFormValues | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [meios, setMeios] = useState<(MeioRascunho & { id?: number })[]>([]);
  const [fiscal, setFiscal] = useState<MarcacaoAtual>({ fiscal_status: null, natureza_fiscal_id: null, beneficiario_id: null });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [casas, setCasas] = useState<CasaDashboard[]>([]);
  const [membros, setMembros] = useState<MembroCasa[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cartoes, setCartoes] = useState<CartaoConta[]>([]);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const moeda = useMoedaDaCasa(values?.casaId);

  const carregar = useCallback(() => {
    setErro(null);
    getCompraEmGrupo(grupoId)
      .then(async (g) => {
        // o rateio e a decisão fiscal são iguais em todas as partes: lê da primeira
        const primeira = await getCompra(g.partes[0].id);
        setGrupo(g);
        setValues({
          casaId: g.casa_id,
          pessoaId: g.pessoa_id,
          categoriaId: g.categoria_id,
          descricao: g.descricao ?? '',
          cartaoContaId: null,
          formaPagamentoId: null,
          data: g.data.slice(0, 10),
          competencia: g.competencia || competenciaAtual(),
          totalParcelas: '1',
          valorParcela: null,
          acertoEixo: g.acerto_eixo ?? null,
          quemPaga: quemPagaDaCompra(primeira.pagadores),
          moedaOriginal: null,
          valorOriginal: null,
          conversao: null,
          conversaoFonte: null,
        });
        setTotal(g.total);
        setMeios(g.partes.map((p) => ({
          id: p.id,
          cartaoContaId: p.cartao_conta_id,
          formaPagamentoId: p.forma_pagamento_id,
          valor: p.valor,
          totalParcelas: String(p.total_parcelas),
          parcelas: p.parcelas.length > 1 ? p.parcelas.map((x) => x.valor) : null,
        })));
        setFiscal({
          fiscal_status: primeira.fiscal_status ?? null,
          natureza_fiscal_id: primeira.natureza_fiscal_id ?? null,
          beneficiario_id: primeira.beneficiario_id ?? null,
        });
      })
      .catch((e: Error) => setErro(e.message));
  }, [grupoId]);

  useEffect(carregar, [carregar]);
  useFocusEffect(carregar);

  useFocusEffect(
    useCallback(() => {
      getDashboard(competenciaAtual()).then((d) => setCasas(d.casas)).catch(() => {});
      getCategorias(true).then(setCategorias).catch(() => {});
      getCartoesContas(true, { comCarteiras: true }).then(setCartoes).catch(() => {});
      getFormasPagamento(true).then(setFormas).catch(() => {});
    }, [])
  );

  useEffect(() => {
    if (values?.casaId == null) return setMembros([]);
    getMembros(values.casaId).then(setMembros).catch(() => setMembros([]));
  }, [values?.casaId]);

  const casaAtual = casas.find((c) => c.id === values?.casaId);
  const usaRateio = casaAtual?.usa_custeio !== false && casaAtual?.pessoal !== true;
  const pagadores = values == null ? undefined : pagadoresParaApi(values.quemPaga, membros.map((m) => m.pessoa_id));
  const acertadas = grupo?.partes.filter((p) => p.em_acerto) ?? [];
  const problema = erroDosMeios(total, meios);

  const podeSalvar =
    acertadas.length === 0 && problema === null && (!usaRateio || pagadores !== undefined) &&
    values != null && values.categoriaId != null && values.pessoaId != null && values.data !== '' && !salvando;

  async function salvar() {
    if (!grupo || !values || values.casaId == null || values.pessoaId == null || values.categoriaId == null || total == null) return;
    setSalvando(true);
    try {
      const api = meiosParaApi(total, meios);
      await updateCompraEmGrupo(grupoId, {
        casa_id: values.casaId,
        pessoa_id: values.pessoaId,
        categoria_id: values.categoriaId,
        descricao: values.descricao.trim() || null,
        data: values.data,
        competencia: values.competencia,
        acerto_eixo: values.acertoEixo,
        ...(usaRateio ? { pagadores } : {}),
        total,
        meios: api.map((m, i) => ({ ...m, ...(meios[i].id != null ? { id: meios[i].id } : {}) })),
      });
      onSalvo();
    } catch (e: unknown) {
      notificar('Erro', (e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function confirmarExcluir() {
    confirmar(
      {
        titulo: 'Excluir compra',
        mensagem: `Esta compra foi paga por ${grupo?.partes.length ?? 2} meios. Deseja excluir todas as partes? Todas as parcelas serão removidas.`,
        textoConfirmar: 'Excluir',
      },
      () => {
        deleteCompraEmGrupo(grupoId)
          .then(onSalvo)
          .catch((e: Error) => notificar('Erro', e.message));
      }
    );
  }

  if (erro) {
    return (
      <View style={styles.center}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable onPress={carregar} style={styles.retry}>
          <Text style={styles.retryTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }
  if (!grupo || !values) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.titulo}>Compra paga por {grupo.partes.length} meios</Text>
        <Text style={styles.aviso}>Os dados comuns valem para todas as partes. Cada meio tem a própria conta, valor e parcelas.</Text>

        <CompraForm
          values={values}
          onChange={setValues}
          casas={casas}
          membros={membros}
          categorias={categorias}
          cartoes={cartoes}
          formas={formas}
          semMeio
          aposPagamento={
            <MeiosDaCompra
              total={total}
              onTotalChange={setTotal}
              meios={meios}
              onChange={(m) => setMeios(m as (MeioRascunho & { id?: number })[])}
              cartoes={cartoes}
              formas={formas}
              moeda={moeda}
              erro={problema}
            />
          }
        />

        {/* o arquivo fica ligado a uma parte e aparece em todas */}
        {values.casaId != null && <ComprovantesDaDespesa compraId={grupo.partes[0].id} casaId={values.casaId} />}
        {jornadaFiscalAtiva && values.casaId != null && (
          <DedutivelDaDespesa compraId={grupo.partes[0].id} grupoId={grupoId} casaId={values.casaId} categoriaId={values.categoriaId} inicial={fiscal} membros={membros} />
        )}

        {acertadas.length > 0 ? (
          <Text style={styles.aviso}>
            A parte paga em {acertadas.map((p) => p.cartao_conta_nome ?? 'sem conta').join(', ')} já entrou num acerto confirmado: para alterar,
            exclua a compra (isso gera o estorno) e lance de novo.
          </Text>
        ) : (
          <Text style={styles.aviso}>Ao salvar, as parcelas de cada parte são apagadas e recriadas.</Text>
        )}

        <Pressable style={[styles.botao, !podeSalvar && styles.botaoDesabilitado]} onPress={salvar} disabled={!podeSalvar}>
          {salvando ? <ActivityIndicator color={cores.textoInverso} /> : <Text style={styles.botaoTexto}>Salvar</Text>}
        </Pressable>

        {grupo.partes.every((p) => p.pode_editar) && (
          <Pressable style={styles.excluir} onPress={confirmarExcluir} disabled={salvando} accessibilityRole="button">
            <Text style={styles.excluirTexto}>Excluir a compra</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:              { flex: 1 },
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  container:         { padding: 24, gap: 12 },
  titulo:            { fontSize: 17, fontWeight: '600' },
  aviso:             { fontSize: 12, color: cores.textoSuave, fontStyle: 'italic' },
  botao:             { backgroundColor: cores.primaria, borderRadius: raio.md, padding: 14, alignItems: 'center', marginTop: 4 },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto:        { color: cores.textoInverso, fontWeight: '600', fontSize: 15 },
  excluir:           { padding: 12, alignItems: 'center' },
  excluirTexto:      { color: cores.negativo, fontSize: 15 },
  erro:              { color: cores.negativo, textAlign: 'center', padding: 16 },
  retry:             { padding: 10 },
  retryTexto:        { color: cores.primaria },
});
