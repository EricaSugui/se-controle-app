import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { corDaPessoa, inicialDaPessoa } from '@/src/utils/avatar';
import { cores } from '@/src/theme/tokens';

type Props = {
  /** Pessoa. Sem id (opção "Nenhuma"/"Todas"), usa o ícone no lugar da inicial. */
  id: number | null;
  nome: string;
  tamanho?: number;
  selecionado?: boolean;
  /** Ícone para a opção sem pessoa (ex.: "account-multiple" para "Todas"). */
  icone?: string;
};

/** Círculo com a inicial da pessoa, cada uma de uma cor; selecionado ganha um anel. */
export function AvatarDePessoa({ id, nome, tamanho = 44, selecionado = false, icone = 'minus-circle-outline' }: Props) {
  const cor = id == null ? '#9E9E9E' : corDaPessoa(id);
  return (
    <View
      style={[
        styles.circulo,
        { width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: cor },
        selecionado && styles.selecionado,
      ]}
    >
      {id == null ? (
        <MaterialCommunityIcons name={icone as never} size={tamanho * 0.55} color={cores.textoInverso} />
      ) : (
        <Text style={[styles.inicial, { fontSize: tamanho * 0.45 }]}>{inicialDaPessoa(nome)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circulo:     { alignItems: 'center', justifyContent: 'center' },
  selecionado: { borderWidth: 3, borderColor: cores.primaria },
  inicial:     { color: cores.textoInverso, fontWeight: '700' },
});
