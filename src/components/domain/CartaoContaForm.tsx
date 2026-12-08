import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CurrencyInput } from '@/src/components/ui/CurrencyInput';
import { DatePickerField } from '@/src/components/ui/DatePickerField';
import type { CartaoConta, CartaoContaInput, MoedaEstrangeira, Pessoa, TipoCartaoConta } from '@/src/types';
import { contasDaMoeda, MOEDAS, nomeDaMoeda } from '@/src/utils/moeda';
import { SeletorDePessoa } from '@/src/components/ui/SeletorDePessoa';

export type CartaoContaFormValues = {
  nome: string;
  tipo: TipoCartaoConta;
  titularId: number | null;
  limite: number | null;
  diaFechamento: string;
  diaVencimento: string;
  contaDebitoId: number | null;
  moeda: MoedaEstrangeira;
  saldoBase: number | null;
  saldoBaseData: string; // AAAA-MM-DD ou ''
  // quem gerencia além do titular (importa extratos e edita a conta)
  gestoresIds: number[];
};

const LABEL_TIPO: Record<TipoCartaoConta, string> = {
  credito: 'Crédito',
  debito: 'Débito',
  aplicacao: 'Aplicação',
  dinheiro: 'Dinheiro',
};

// saldo_base e saldo_base_data são um par: o backend rejeita um sem o outro.
export function parSaldoCompleto(values: CartaoContaFormValues): boolean {
  return (values.saldoBase == null) === (values.saldoBaseData === '');
}

// Campos de um tipo enviados no outro são rejeitados com 400 — o payload
// zera o que não pertence ao tipo atual (o form pode ter estado residual
// de quando outro tipo estava selecionado).
// gestores_ids só vai quando quem salva é o titular (o backend recusa de
// quem só gerencia, e de quem cadastra a conta para outra pessoa).
export function cartaoContaParaInput(
  values: CartaoContaFormValues,
  opcoes: { enviarGestores: boolean } = { enviarGestores: false }
): CartaoContaInput {
  const ehCredito = values.tipo === 'credito';
  return {
    nome: values.nome.trim(),
    tipo: values.tipo,
    titular_id: values.titularId!,
    moeda: values.moeda,
    limite: ehCredito ? values.limite : null,
    dia_fechamento: ehCredito && values.diaFechamento ? Number(values.diaFechamento) : null,
    dia_vencimento: ehCredito && values.diaVencimento ? Number(values.diaVencimento) : null,
    conta_debito_id: ehCredito ? values.contaDebitoId : null,
    saldo_base: ehCredito ? null : values.saldoBase,
    saldo_base_data: !ehCredito && values.saldoBaseData ? values.saldoBaseData : null,
    ...(opcoes.enviarGestores ? { gestores_ids: values.gestoresIds.filter((id) => id !== values.titularId) } : {}),
  };
}

/** Quem pode gerenciar: tem login e não é o titular. */
export function candidatosAGestor(pessoas: Pessoa[], titularId: number | null): Pessoa[] {
  return pessoas.filter((p) => p.id !== titularId && p.supabase_user_id);
}

type Props = {
  values: CartaoContaFormValues;
  onChange: (values: CartaoContaFormValues) => void;
  pessoas: Pessoa[];
  contas: CartaoConta[]; // candidatas a conta de débito da fatura
  // Quem gerencia: editável só para o titular; null esconde a seção.
  gestores?: { candidatos: Pessoa[]; editavel: boolean; aviso?: string | null } | null;
  // Quem só gerencia a conta não troca o titular.
  podeTrocarTitular?: boolean;
  // onde a conta nessa moeda fica disponível, ou que o app vai oferecer o espaço dela
  avisoDaMoeda?: string | null;
};

export function CartaoContaForm({ values, onChange, pessoas, contas, gestores = null, podeTrocarTitular = true, avisoDaMoeda = null }: Props) {
  function set<K extends keyof CartaoContaFormValues>(key: K, value: CartaoContaFormValues[K]) {
    onChange({ ...values, [key]: value });
  }

  const contasDebito = contasDaMoeda(
    contas.filter((c) => c.tipo !== 'credito' && c.ativo && c.titular_id === values.titularId),
    values.moeda
  );

  return (
    <View style={styles.form}>
      <Text style={styles.label}>Nome</Text>
      <TextInput
        style={styles.input}
        value={values.nome}
        onChangeText={(v) => set('nome', v)}
        placeholder="Ex: Nubank"
      />

      <Text style={styles.label}>Tipo</Text>
      <View style={styles.opcoesContainer}>
        {(['credito', 'debito', 'aplicacao'] as const).map((tipo) => (
          <Pressable
            key={tipo}
            style={[styles.opcao, values.tipo === tipo && styles.opcaoAtiva]}
            onPress={() => set('tipo', tipo)}
          >
            <Text style={[styles.opcaoTexto, values.tipo === tipo && styles.opcaoTextoAtivo]}>
              {LABEL_TIPO[tipo]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Moeda</Text>
      <View style={styles.opcoesContainer}>
        {MOEDAS.map((m) => (
          <Pressable
            key={m.codigo}
            style={[styles.opcao, values.moeda === m.codigo && styles.opcaoAtiva]}
            // a conta que paga a fatura tem de ser da mesma moeda: trocar invalida a escolha anterior
            onPress={() => onChange({ ...values, moeda: m.codigo, contaDebitoId: null })}
          >
            <Text style={[styles.opcaoTexto, values.moeda === m.codigo && styles.opcaoTextoAtivo]}>
              {m.simbolo} {m.nome}
            </Text>
          </Pressable>
        ))}
      </View>
      {avisoDaMoeda && <Text style={styles.ajuda}>{avisoDaMoeda}</Text>}
      {values.moeda !== 'BRL' && (
        <Text style={styles.ajuda}>
          Só despesas e receitas de uma casa em {nomeDaMoeda(values.moeda)} ligam a esta conta. A moeda não muda depois que a conta tem lançamentos; importar extrato e conferir saldo ainda não valem para ela.
        </Text>
      )}

      {pessoas.length > 1 && podeTrocarTitular && (
        <>
          <Text style={styles.label}>Titular</Text>
          <SeletorDePessoa
            pessoas={pessoas.map((p) => ({ id: p.id, nome: p.nome }))}
            valor={values.titularId}
            titulo="Titular"
            // a conta de débito deve ser do mesmo titular: trocar o titular invalida a seleção anterior
            onChange={(id) => id != null && onChange({ ...values, titularId: id, contaDebitoId: null })}
          />
        </>
      )}

      {gestores && (
        <>
          <Text style={styles.label}>Quem mais gerencia esta conta</Text>
          {gestores.editavel && gestores.candidatos.length > 0 && (
            <View style={styles.opcoesContainer}>
              {gestores.candidatos.map((p) => {
                const ativo = values.gestoresIds.includes(p.id);
                return (
                  <Pressable
                    key={p.id}
                    style={[styles.opcao, ativo && styles.opcaoAtiva]}
                    onPress={() =>
                      set('gestoresIds', ativo ? values.gestoresIds.filter((id) => id !== p.id) : [...values.gestoresIds, p.id])
                    }
                  >
                    <Text style={[styles.opcaoTexto, ativo && styles.opcaoTextoAtivo]}>{p.nome}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {gestores.editavel && gestores.candidatos.length === 0 && (
            <Text style={styles.ajuda}>Ninguém das suas casas com login para escolher.</Text>
          )}
          {!gestores.editavel && (
            <Text style={styles.ajuda}>
              {gestores.candidatos.length > 0 ? gestores.candidatos.map((p) => p.nome).join(', ') : 'Só o titular.'}
            </Text>
          )}
          <Text style={styles.ajuda}>
            {gestores.aviso ?? 'Quem gerencia importa extratos e edita a conta, mas não troca o titular.'}
          </Text>
        </>
      )}

      {values.tipo === 'credito' && (
        <>
          <Text style={styles.label}>Limite</Text>
          <CurrencyInput moeda={values.moeda} value={values.limite} onChange={(v) => set('limite', v)} />

          <Text style={styles.label}>Dia de fechamento</Text>
          <TextInput
            style={styles.input}
            value={values.diaFechamento}
            onChangeText={(v) => set('diaFechamento', v)}
            placeholder="Ex: 19"
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Dia de vencimento</Text>
          <TextInput
            style={styles.input}
            value={values.diaVencimento}
            onChangeText={(v) => set('diaVencimento', v)}
            placeholder="Ex: 25"
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Conta que paga a fatura</Text>
          <View style={styles.opcoesContainer}>
            <Pressable
              style={[styles.opcao, values.contaDebitoId === null && styles.opcaoAtiva]}
              onPress={() => set('contaDebitoId', null)}
            >
              <Text style={[styles.opcaoTexto, values.contaDebitoId === null && styles.opcaoTextoAtivo]}>
                Nenhuma
              </Text>
            </Pressable>
            {contasDebito.map((c) => (
              <Pressable
                key={c.id}
                style={[styles.opcao, values.contaDebitoId === c.id && styles.opcaoAtiva]}
                onPress={() => set('contaDebitoId', c.id)}
              >
                <Text style={[styles.opcaoTexto, values.contaDebitoId === c.id && styles.opcaoTextoAtivo]}>
                  {c.nome}
                </Text>
              </Pressable>
            ))}
          </View>
          {values.contaDebitoId === null && (
            <Text style={styles.hint}>
              Sem conta de débito, o cartão fica fora da projeção de saldo.
            </Text>
          )}
        </>
      )}

      {values.tipo !== 'credito' && (
        <>
          <Text style={styles.label}>Saldo atual (opcional)</Text>
          <CurrencyInput moeda={values.moeda} value={values.saldoBase} onChange={(v) => set('saldoBase', v)} />

          <Text style={styles.label}>Data do saldo</Text>
          <View style={styles.dataRow}>
            <View style={{ flex: 1 }}>
              <DatePickerField
                valor={values.saldoBaseData}
                onSelecionar={(v) => set('saldoBaseData', v)}
                placeholder="Data do saldo informado"
              />
            </View>
            {values.saldoBaseData !== '' && (
              <Pressable onPress={() => set('saldoBaseData', '')}>
                <Text style={styles.remover}>Remover</Text>
              </Pressable>
            )}
          </View>
          {!parSaldoCompleto(values) && (
            <Text style={styles.hint}>Informe saldo e data juntos, ou nenhum dos dois.</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form:            { gap: 6 },
  label:           { fontSize: 14, color: '#555', marginTop: 10 },
  input:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  hint:            { fontSize: 12, color: '#e65100', marginTop: 2 },
  ajuda:           { fontSize: 12, color: '#777', marginTop: 2 },

  dataRow:         { flexDirection: 'row', alignItems: 'center', gap: 12 },
  remover:         { color: '#c62828', fontSize: 14 },

  opcoesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcao:           { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  opcaoAtiva:      { borderColor: '#1565c0', backgroundColor: '#e3f2fd' },
  opcaoTexto:      { fontSize: 14, color: '#555' },
  opcaoTextoAtivo: { color: '#1565c0', fontWeight: '600' },
});
