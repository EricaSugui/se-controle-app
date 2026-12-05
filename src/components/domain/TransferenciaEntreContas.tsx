import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LigarAMao } from '@/src/components/domain/LigarAMao';
import { formatCurrency } from '@/src/utils/formatters';
import { decisaoDaEscolha, textoDaRegistrada, textoDoPar, tituloDoPar, type EscolhaInicial } from '@/src/utils/transferencia';
import { cores, raio } from '@/src/theme/tokens';
import type { ContaDeTransferencia, DecisaoMovimentoInput, MovimentoRevisao } from '@/src/types';

type Props = {
  movimento: MovimentoRevisao;
  contas: ContaDeTransferencia[];
  saida: boolean;
  inicial: EscolhaInicial;
  /** null enquanto a escolha não está completa. */
  onEscolher: (decisao: DecisaoMovimentoInput | null) => void;
  onCadastrarConta: () => void;
};

// A linha é dinheiro que mudou de conta: ligar ao que o outro lado já
// registrou, ou registrar escolhendo a outra conta (de outra pessoa, é repasse).
export function TransferenciaEntreContas({ movimento: m, contas, saida, inicial, onEscolher, onCadastrarConta }: Props) {
  const registradas = m.transferencias_registradas ?? [];
  const pares = m.pares_de_transferencia ?? [];
  const [escolha, setEscolha] = useState(inicial);
  const proprias = contas.filter((c) => !c.repasse);
  const deOutros = contas.filter((c) => c.repasse);
  const repasse =
    deOutros.some((c) => c.id === escolha.contaId) || pares.some((p) => p.repasse && p.movimento_id === escolha.parId) || registradas.some((t) => t.repasse && t.id === escolha.transferenciaId);

  function escolher(nova: EscolhaInicial) {
    setEscolha(nova);
    onEscolher(decisaoDaEscolha(nova));
  }

  const [aMao, setAMao] = useState(false);
  function alternarAMao() {
    onEscolher(aMao ? decisaoDaEscolha(escolha) : null);
    setAMao(!aMao);
  }

  const ficha = (c: ContaDeTransferencia, rotulo: string) => (
    <Pressable key={c.id} style={[styles.ficha, escolha.contaId === c.id && styles.ativa]} onPress={() => escolher({ transferenciaId: null, contaId: c.id })}>
      <Text style={styles.fichaTexto}>{rotulo}</Text>
    </Pressable>
  );

  if (aMao) {
    return (
      <View style={styles.bloco}>
        <Pressable onPress={alternarAMao}>
          <Text style={styles.link}>‹ Voltar às opções</Text>
        </Pressable>
        <LigarAMao movimento={m} saida={saida} onEscolher={onEscolher} />
      </View>
    );
  }

  return (
    <View style={styles.bloco}>
      {registradas.length > 0 && (
        <>
          <Text style={styles.titulo}>Já registrada pelo outro lado</Text>
          {registradas.map((t) => {
            const texto = textoDaRegistrada(t, saida);
            return (
              <Pressable
                key={t.id}
                style={[styles.opcao, escolha.transferenciaId === t.id && styles.ativa]}
                onPress={() => escolher({ transferenciaId: t.id, contaId: null })}
              >
                <Text style={styles.opcaoTitulo}>{texto.titulo}</Text>
                <Text style={styles.detalhe}>{formatCurrency(t.valor)} · {texto.detalhe}</Text>
              </Pressable>
            );
          })}
          {contas.length > 0 && (
            <Text style={styles.detalhe}>Se for a mesma, ligue a ela: registrar outra conta duas vezes.</Text>
          )}
        </>
      )}

      {pares.length > 0 && (
        <>
          <Text style={styles.titulo}>{pares.length === 1 ? 'No extrato de outra conta' : 'No extrato de outra conta: qual é?'}</Text>
          {pares.map((p) => (
            <Pressable
              key={p.movimento_id}
              style={[styles.opcao, escolha.parId === p.movimento_id && styles.ativa]}
              onPress={() => escolher({ transferenciaId: null, contaId: null, parId: p.movimento_id })}
            >
              <Text style={styles.opcaoTitulo}>{tituloDoPar(m, p)}</Text>
              <Text style={styles.detalhe}>{textoDoPar(p)}</Text>
            </Pressable>
          ))}
          <Text style={styles.detalhe}>Confirmar liga as duas linhas de uma vez.</Text>
        </>
      )}

      {registradas.length + pares.length > 0 && contas.length > 0 && <Text style={styles.titulo}>Ou escolher só a conta</Text>}
      {proprias.length > 0 && (
        <>
          <Text style={styles.titulo}>{saida ? 'Para qual conta da mesma pessoa foi?' : 'De qual conta da mesma pessoa veio?'}</Text>
          <View style={styles.fichas}>{proprias.map((c) => ficha(c, `${c.nome}${c.tipo === 'aplicacao' ? ' (aplicação)' : ''}`))}</View>
        </>
      )}
      {deOutros.length > 0 && (
        <>
          <Text style={styles.titulo}>{saida ? 'Repasse: para outra pessoa' : 'Repasse: de outra pessoa'}</Text>
          <View style={styles.fichas}>{deOutros.map((c) => ficha(c, `${c.titular_nome} · ${c.nome}`))}</View>
        </>
      )}
      {contas.length === 0 && <Text style={styles.detalhe}>Não há outra conta que você acompanhe no Tenência.</Text>}

      <Pressable onPress={alternarAMao}>
        <Text style={styles.link}>Os valores ou as datas não batem: ligar à mão</Text>
      </Pressable>
      <Pressable onPress={onCadastrarConta}>
        <Text style={styles.link}>A outra conta não está aqui: cadastrar</Text>
      </Pressable>

      <Text style={styles.detalhe}>
        Muda o saldo das duas contas. Não é gasto nem receita{repasse ? ', e não mexe no acerto da casa' : ''}.
      </Text>
      <Text style={styles.detalhe}>
        Só aparecem contas que você acompanha. Dinheiro para a conta de alguém que você não acompanha ainda não dá para registrar aqui.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bloco:       { gap: 8 },
  titulo:      { fontSize: 14, fontWeight: '600', marginTop: 4 },
  opcao:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, padding: 12, gap: 2 },
  opcaoTitulo: { fontSize: 14, fontWeight: '500' },
  detalhe:     { fontSize: 13, color: cores.textoMedio },
  fichas:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha:       { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingVertical: 10, paddingHorizontal: 14 },
  fichaTexto:  { fontSize: 14 },
  ativa:       { borderColor: cores.primaria, backgroundColor: cores.primariaSuave },
  link:        { color: cores.primaria, fontSize: 14, paddingVertical: 4 },
});
