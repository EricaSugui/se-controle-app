import { useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cores, raio } from '@/src/theme/tokens';
import { FOTO_INTEIRA, arrastar, caber, ehFotoInteira, girada, girar, type Alca, type Recorte } from '@/src/utils/recorte';

export type PedidoDeRecorte = {
  uri: string;
  largura: number;
  altura: number;
  /** o recorte escolhido (a foto inteira, se não recortou); null: desistiu do envio */
  responder: (recorte: Recorte | null) => void;
};

/**
 * Antes de enviar a foto de um comprovante: "Enviar assim mesmo" ou
 * "Recortar", e "Girar" para a que saiu de lado. Só o recorte sai do aparelho. Igual no app, na web e no iPhone.
 */
export function RecorteDaFoto({ pedido }: { pedido: PedidoDeRecorte | null }) {
  if (!pedido) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={() => pedido.responder(null)}>
      <Conteudo pedido={pedido} />
    </Modal>
  );
}

function Conteudo({ pedido }: { pedido: PedidoDeRecorte }) {
  const margens = useSafeAreaInsets();
  const [recortando, setRecortando] = useState(false);
  const [recorte, setRecorte] = useState<Recorte>(FOTO_INTEIRA);
  const [area, setArea] = useState({ largura: 0, altura: 0 });
  const vista = girada(pedido.largura, pedido.altura, recorte.giro);
  const foto = caber(area.largura, area.altura, vista.largura, vista.altura);
  // a imagem é desenhada no tamanho dela e girada em torno do centro do quadro
  const desenho = girada(foto.largura, foto.altura, recorte.giro);

  return (
    <View style={[styles.tela, { paddingTop: margens.top + 8, paddingBottom: margens.bottom + 12 }]}>
      <View style={styles.topo}>
        <Pressable onPress={() => pedido.responder(null)} hitSlop={12} accessibilityRole="button">
          <Text style={styles.link}>Cancelar</Text>
        </Pressable>
        <Text style={styles.dica}>{recortando ? 'Arraste as bordas até a nota' : 'Conferir a foto'}</Text>
      </View>

      <View style={styles.palco}>
        <View
          style={styles.area}
          onLayout={(e) => setArea({ largura: e.nativeEvent.layout.width, altura: e.nativeEvent.layout.height })}
        >
          {foto.largura > 0 ? (
            <View style={{ width: foto.largura, height: foto.altura }}>
              <Image
                source={{ uri: pedido.uri }}
                style={{
                  position: 'absolute',
                  left: (foto.largura - desenho.largura) / 2,
                  top: (foto.altura - desenho.altura) / 2,
                  width: desenho.largura,
                  height: desenho.altura,
                  transform: [{ rotate: `${recorte.giro ?? 0}deg` }],
                }}
                resizeMode="stretch"
                accessibilityLabel="Foto do comprovante"
              />
              {recortando ? <Moldura recorte={recorte} onMudar={setRecorte} largura={foto.largura} altura={foto.altura} /> : null}
            </View>
          ) : null}
        </View>
      </View>

      <Pressable style={styles.girar} onPress={() => setRecorte(girar)} accessibilityRole="button">
        <Text style={styles.link}>↻ Girar</Text>
      </Pressable>

      <View style={styles.botoes}>
        {recortando ? (
          <>
            <Botao
              texto="Voltar"
              onPress={() => {
                // desfaz o recorte, mantém o giro
                setRecorte((r) => ({ ...FOTO_INTEIRA, giro: r.giro }));
                setRecortando(false);
              }}
            />
            <Botao texto={ehFotoInteira(recorte) ? 'Enviar assim mesmo' : 'Enviar recorte'} cheio onPress={() => pedido.responder(recorte)} />
          </>
        ) : (
          <>
            <Botao texto="Enviar assim mesmo" onPress={() => pedido.responder(recorte)} />
            <Botao texto="Recortar" cheio onPress={() => setRecortando(true)} />
          </>
        )}
      </View>
    </View>
  );
}

function Botao({ texto, cheio, onPress }: { texto: string; cheio?: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.botao, cheio && styles.botaoCheio]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.textoBotao}>{texto}</Text>
    </Pressable>
  );
}

const ALCAS: { nome: string; x: number; y: number; alca: Alca }[] = [
  { nome: 'canto superior esquerdo', x: 0, y: 0, alca: { esquerda: true, topo: true } },
  { nome: 'borda de cima', x: 0.5, y: 0, alca: { topo: true } },
  { nome: 'canto superior direito', x: 1, y: 0, alca: { direita: true, topo: true } },
  { nome: 'borda esquerda', x: 0, y: 0.5, alca: { esquerda: true } },
  { nome: 'borda direita', x: 1, y: 0.5, alca: { direita: true } },
  { nome: 'canto inferior esquerdo', x: 0, y: 1, alca: { esquerda: true, base: true } },
  { nome: 'borda de baixo', x: 0.5, y: 1, alca: { base: true } },
  { nome: 'canto inferior direito', x: 1, y: 1, alca: { direita: true, base: true } },
];

type MolduraProps = { recorte: Recorte; onMudar: (r: Recorte) => void; largura: number; altura: number };

function Moldura({ recorte, onMudar, largura, altura }: MolduraProps) {
  const e = recorte.x * largura;
  const t = recorte.y * altura;
  const l = recorte.largura * largura;
  const a = recorte.altura * altura;
  const medidas = { recorte, onMudar, largura, altura };

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* o que fica de fora, escurecido */}
      <View style={[styles.fora, { left: 0, top: 0, width: largura, height: t }]} />
      <View style={[styles.fora, { left: 0, top: t + a, width: largura, height: Math.max(0, altura - t - a) }]} />
      <View style={[styles.fora, { left: 0, top: t, width: e, height: a }]} />
      <View style={[styles.fora, { left: e + l, top: t, width: Math.max(0, largura - e - l), height: a }]} />

      <Arrastavel {...medidas} alca="mover" nome="mover o recorte" style={[styles.quadro, { left: e, top: t, width: l, height: a }]} />
      {ALCAS.map((p) => (
        <Arrastavel {...medidas} key={p.nome} alca={p.alca} nome={p.nome} style={[styles.alca, { left: e + p.x * l - TOQUE / 2, top: t + p.y * a - TOQUE / 2 }]}>
          <View style={styles.ponto} />
        </Arrastavel>
      ))}
    </View>
  );
}

type ArrastavelProps = MolduraProps & { alca: Alca; nome: string; style: object[]; children?: React.ReactNode };

function Arrastavel({ alca, nome, style, children, ...medidas }: ArrastavelProps) {
  // o gesto é criado uma vez; as medidas atuais chegam por referência
  const atual = useRef(medidas);
  atual.current = medidas;
  const inicio = useRef(medidas.recorte);
  const gesto = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          inicio.current = atual.current.recorte;
        },
        onPanResponderMove: (_, g) => {
          const { largura, altura, onMudar } = atual.current;
          onMudar(arrastar(inicio.current, alca, g.dx / largura, g.dy / altura));
        },
      }),
    [alca]
  );

  return (
    <View {...gesto.panHandlers} style={[...style, semRolagem]} accessibilityLabel={nome}>
      {children}
    </View>
  );
}

const TOQUE = 44;
// no navegador do celular, arrastar não pode rolar nem ampliar a página
const semRolagem = (Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } : {}) as object;

const styles = StyleSheet.create({
  tela:       { flex: 1, backgroundColor: '#000', paddingHorizontal: 12 },
  topo:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, gap: 12 },
  link:       { color: cores.textoInverso, fontSize: 15, fontWeight: '600' },
  dica:       { color: cores.textoInverso, fontSize: 14, flexShrink: 1, textAlign: 'right' },
  // a margem deixa as alças das bordas fora da área de gestos do aparelho
  palco:      { flex: 1, padding: TOQUE / 2 },
  area:       { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fora:       { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  quadro:     { position: 'absolute', borderWidth: 2, borderColor: '#fff' },
  alca:       { position: 'absolute', width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center' },
  ponto:      { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 3, borderColor: cores.primaria },
  girar:      { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24, marginBottom: 6 },
  botoes:     { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  botao:      { flex: 1, maxWidth: 260, borderWidth: 1, borderColor: '#fff', borderRadius: raio.md, paddingVertical: 13, alignItems: 'center' },
  botaoCheio: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  textoBotao: { color: cores.textoInverso, fontSize: 15, fontWeight: '600' },
});
