import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/src/components/ui/Button';
import { Sheet } from '@/src/components/ui/Sheet';
import { useAuth } from '@/src/context/AuthContext';
import { cores, raio } from '@/src/theme/tokens';
import { hojeLocal } from '@/src/utils/carteira';
import {
  abertoPeloAppInstalado,
  aparelhoDesteNavegador,
  DIAS_AGORA_NAO,
  guardarEscolhaDoCartao,
  lerEscolhaDoCartao,
  mostrarCartaoDeInstalar,
  somarDias,
} from '@/src/utils/instalarNoIphone';

// Instalar na tela de início do iPhone ou iPad (docs/planos/instalar-no-iphone.md, no workspace).

const PASSOS: { icone: keyof typeof Ionicons.glyphMap; texto: string }[] = [
  { icone: 'share-outline', texto: 'Toque em Compartilhar, o quadrado com a seta para cima. Se ele não estiver na barra do navegador, toque antes no botão de menu ao lado do endereço (··· ou ≡).' },
  { icone: 'add-circle-outline', texto: 'Toque em "Ver Mais" (a seta para baixo) e depois em "Adicionar à Tela de Início". Sem "Ver Mais", role as opções até achar.' },
  { icone: 'checkmark-circle-outline', texto: 'Toque em "Adicionar". O ícone do Tenência aparece na tela de início.' },
];

/** A janela com os passos. `onJaInstalei` só existe quando faz sentido (iPhone ou iPad, pelo navegador). */
export function JanelaComoInstalar({ visivel, onFechar, onJaInstalei }: { visivel: boolean; onFechar: () => void; onJaInstalei?: () => void }) {
  return (
    <Sheet visivel={visivel} titulo="Instalar no iPhone ou iPad" onFechar={onFechar}>
      <ScrollView contentContainerStyle={styles.janela}>
        {PASSOS.map((p, i) => (
          <View key={p.icone} style={styles.passo}>
            <View style={styles.numero}>
              <Text style={styles.numeroTexto}>{i + 1}</Text>
            </View>
            <Ionicons name={p.icone} size={24} color={cores.primaria} />
            <Text style={styles.passoTexto}>{p.texto}</Text>
          </View>
        ))}
        <View style={styles.aviso}>
          <Ionicons name="information-circle-outline" size={18} color={cores.textoMedio} />
          <Text style={styles.avisoTexto}>
            No app instalado, você entra de novo uma vez: o iPhone guarda os dados dele separados dos do navegador.
          </Text>
        </View>
        {onJaInstalei && <Button label="Pronto, já instalei" onPress={onJaInstalei} />}
      </ScrollView>
    </Sheet>
  );
}

/** Cartão do dashboard: só no iPhone ou iPad, pelo navegador, para quem ainda não tem o app naquele tipo de aparelho. */
export function CartaoInstalarNoIphone() {
  const { user } = useAuth();
  const [visivel, setVisivel] = useState(false);
  const [janela, setJanela] = useState(false);
  const [instalou, setInstalou] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || !user) return;
    setVisivel(
      mostrarCartaoDeInstalar({
        aparelho: aparelhoDesteNavegador(),
        instalado: abertoPeloAppInstalado(),
        appInstalado: user.app_instalado,
        escolha: lerEscolhaDoCartao(),
        hoje: hojeLocal(),
      })
    );
  }, [user]);

  if (instalou) {
    return (
      <View style={styles.cartao}>
        <Ionicons name="checkmark-circle-outline" size={24} color={cores.positivo} />
        <View style={styles.corpo}>
          <Text style={styles.titulo}>Agora abra pelo ícone na tela de início</Text>
          <Text style={styles.texto}>Lá o Tenência abre em tela cheia. Você entra de novo uma vez.</Text>
          <View style={styles.acoes}>
            <Button label="Entendi" variant="outline" onPress={() => setInstalou(false)} />
          </View>
        </View>
      </View>
    );
  }

  if (!visivel) return null;

  const esconder = (escolha: Parameters<typeof guardarEscolhaDoCartao>[0]) => {
    guardarEscolhaDoCartao(escolha);
    setVisivel(false);
  };

  return (
    <View style={styles.cartao}>
      <Ionicons name="phone-portrait-outline" size={24} color={cores.primaria} />
      <View style={styles.corpo}>
        <Text style={styles.titulo}>Use o Tenência como app</Text>
        <Text style={styles.texto}>Em tela cheia e com ícone na tela de início, sem as barras do navegador.</Text>
        <View style={styles.acoes}>
          <Button label="Como instalar" onPress={() => setJanela(true)} />
          <Button label="Agora não" variant="outline" onPress={() => esconder({ agoraNaoAte: somarDias(hojeLocal(), DIAS_AGORA_NAO) })} />
        </View>
        <Pressable onPress={() => esconder({ naoMostrar: true })} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.naoMostrar}>Não mostrar mais</Text>
        </Pressable>
      </View>
      <JanelaComoInstalar
        visivel={janela}
        onFechar={() => setJanela(false)}
        onJaInstalei={() => {
          setJanela(false);
          esconder({ jaInstalei: true });
          setInstalou(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: raio.md,
    backgroundColor: cores.primariaSuave,
  },
  corpo: { flex: 1, gap: 6 },
  titulo: { color: cores.textoForte, fontSize: 16, fontWeight: '600' },
  texto: { color: cores.textoMedio, fontSize: 14, lineHeight: 20 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  naoMostrar: { color: cores.textoSuave, fontSize: 13, textDecorationLine: 'underline', marginTop: 2 },
  janela: { gap: 14, paddingBottom: 8 },
  passo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  numero: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: cores.primariaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroTexto: { color: cores.primaria, fontWeight: '700', fontSize: 13 },
  passoTexto: { flex: 1, color: cores.textoForte, fontSize: 15, lineHeight: 21 },
  aviso: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: raio.md, backgroundColor: cores.fundoSuave },
  avisoTexto: { flex: 1, color: cores.textoMedio, fontSize: 13, lineHeight: 19 },
});
