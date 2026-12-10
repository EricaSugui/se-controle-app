import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState, type CSSProperties } from 'react';
import { formatDate } from '@/src/utils/formatters';
import { alturaCampo, cores, raio } from '@/src/theme/tokens';

type Props = {
  valor: string; // formato "AAAA-MM-DD" ou ''
  onSelecionar: (data: string) => void;
  placeholder?: string;
};

function paraData(valor: string): Date {
  if (!valor) return new Date();
  const [ano, mes, dia] = valor.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function paraTexto(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function DatePickerField({ valor, onSelecionar, placeholder = 'Selecionar data' }: Props) {
  const [pickerIosVisivel, setPickerIosVisivel] = useState(false);

  // No web o picker nativo não existe (DateTimePickerAndroid é no-op e o
  // componente iOS nunca renderiza) — usamos o <input type="date"> do DOM,
  // que já trabalha no mesmo formato AAAA-MM-DD.
  if (Platform.OS === 'web') {
    return <CampoDataWeb valor={valor} onSelecionar={onSelecionar} placeholder={placeholder} />;
  }

  function abrir() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: paraData(valor),
        mode: 'date',
        onChange: (event, dataSelecionada) => {
          if (event.type === 'set' && dataSelecionada) onSelecionar(paraTexto(dataSelecionada));
        },
      });
    } else {
      setPickerIosVisivel(true);
    }
  }

  return (
    <>
      <Pressable style={styles.input} onPress={abrir}>
        <Text style={valor ? styles.texto : styles.placeholder}>
          {valor ? formatDate(valor) : placeholder}
        </Text>
      </Pressable>

      {Platform.OS === 'ios' && pickerIosVisivel && (
        <DateTimePicker
          value={paraData(valor)}
          mode="date"
          display="spinner"
          onChange={(event, dataSelecionada) => {
            setPickerIosVisivel(false);
            if (event.type === 'set' && dataSelecionada) onSelecionar(paraTexto(dataSelecionada));
          }}
        />
      )}
    </>
  );
}

// O formato que o <input type="date"> mostra é do navegador, não do app: no
// Safari do iPhone sai "10 de dez. de 2026", no Chrome do computador
// "10/12/2026", e não há CSS que mude. Em tela de toque o app escreve a data
// (DD/MM/AAAA) e deixa o input invisível por cima: o toque ainda abre o
// seletor nativo. No computador fica o input visível, onde dá para digitar.
// O modo só é decidido depois de montar: no build estático não há janela.
function CampoDataWeb({ valor, onSelecionar, placeholder }: Required<Props>) {
  const [toque, setToque] = useState(false);
  useEffect(() => {
    setToque(typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true);
  }, []);

  if (!toque) {
    return (
      <input
        type="date"
        value={valor}
        onChange={(e) => onSelecionar(e.target.value)}
        className="campo-data"
        style={webInputStyle}
      />
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', minWidth: 0 }}>
      <div style={{ ...webInputStyle, display: 'flex', alignItems: 'center', color: valor ? cores.texto : cores.textoSuave }}>
        {valor ? formatDate(valor) : placeholder}
      </div>
      <input
        type="date"
        value={valor}
        onChange={(e) => onSelecionar(e.target.value)}
        aria-label="Data"
        // fonte 16: abaixo disso o Safari do iPhone dá zoom ao tocar
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, fontSize: 16, border: 0, margin: 0, padding: 0 }}
      />
    </div>
  );
}

const styles = StyleSheet.create({
  input:      { borderWidth: 1, borderColor: cores.borda, borderRadius: raio.md, paddingHorizontal: 12, height: alturaCampo, justifyContent: 'center' },
  texto:       { fontSize: 16, color: cores.texto },
  placeholder: { fontSize: 16, color: cores.textoSuave },
});

// Espelha styles.input para o elemento DOM usado no web.
const webInputStyle: CSSProperties = {
  border: `1px solid ${cores.borda}`,
  borderRadius: raio.md,
  padding: 12,
  fontSize: 16,
  // 'inherit' pegava a fonte do body, que não tem: no Safari do iPhone virava serifada
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  color: cores.texto,
  backgroundColor: 'transparent',
  // ocupa a coluna (data e competência lado a lado), sem passar dela
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  // No Safari do iPhone a aparência nativa impõe largura mínima própria e
  // passava da coluna em tela pequena (iPhone SE). Sem ela, vale a largura acima;
  // o alinhamento à esquerda está em app/+html.tsx (.campo-data).
  WebkitAppearance: 'none',
  appearance: 'none',
  display: 'block',
  height: alturaCampo,
};
