import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/src/components/ui/Button';
import { JanelaComoInstalar } from '@/src/components/domain/InstalarNoIphone';
import { abertoPeloAppInstalado, aparelhoDesteNavegador, guardarEscolhaDoCartao } from '@/src/utils/instalarNoIphone';
import { router } from 'expo-router';
import { useOnboarding } from '@/src/context/OnboardingContext';
import { cores, raio } from '@/src/theme/tokens';

const SECOES = [
  {
    titulo: 'Primeiros passos',
    texto: 'Comece criando ou entrando em uma casa. Depois, registre uma despesa para visualizar os primeiros resultados no dashboard.',
  },
  {
    titulo: 'Como registrar uma despesa',
    texto: 'Informe quem realizou a despesa, a categoria, o valor, a data e, quando aplicável, o cartão ou conta usado. O parcelamento distribui o valor nas parcelas correspondentes.',
  },
  {
    titulo: 'Caixa e competência',
    texto: 'Caixa mostra quando o dinheiro realmente sai da conta ou da fatura. Competência mostra o mês ao qual a despesa pertence, mesmo que o pagamento aconteça depois.',
  },
  {
    titulo: 'Combinado de custeio',
    texto: 'Define quanto cada pessoa deve participar das despesas da casa. É opcional para quem usa o sistema individualmente.',
  },
  {
    titulo: 'Acerto de contas',
    texto: 'Compara quanto cada pessoa deveria pagar com quanto realmente desembolsou, mostrando o saldo entre as pessoas da casa. Cada acerto confirmado fica guardado no histórico com o PDF das contas do seu período: o saldo que veio, as despesas novas, o que mudou e os pagamentos. Ver tudo desde o começo mostra a conta inteira.',
  },
  {
    titulo: 'Importar extrato e fatura',
    texto: 'Em Mais → Importar extrato, escolha a conta ou o cartão e o arquivo do banco. Você revisa cada movimento: criar a despesa ou a receita (o formulário já vem preenchido), ligar ao que já lançou ou marcar que não é gasto nem receita, como pagamento de fatura (aí você diz qual fatura foi paga: a fatura do cartão soma os pagamentos, mesmo feitos em partes ou antes do vencimento, e mostra se está paga, paga em parte, parcelada ou paga a mais; se a fatura do cartão também foi importada, o pagamento na conta e o crédito na fatura viram um par, e decidir um resolve o outro). Nada é lançado sem você confirmar, importar o mesmo período de novo não duplica nada, e você pode parar e continuar depois. No app Android, dá também para mandar o arquivo direto do app do banco, do e-mail ou do WhatsApp: toque em Compartilhar, escolha o Tenência e diga se é extrato ou fatura (escolhendo a conta) ou comprovante (escolhendo a casa).',
  },
  {
    titulo: 'Transferência e repasse',
    texto: 'Dinheiro que mudou de conta não é gasto nem receita: na revisão do extrato, use Transferência ou repasse e escolha a outra conta. Se a conta é de outra pessoa e você não a vê, escolha só a pessoa: o repasse fica pendente até ela confirmar em Mais → Repasses, ou ligar a linha do extrato dela. Ela também pode contestar. Marque Quita o acerto se o dinheiro paga o que se deve numa casa.',
  },
  {
    titulo: 'Carteira (dinheiro vivo)',
    texto: 'Cada pessoa tem a sua carteira, em Mais → Cartões e contas. Abra e informe quanto há na mão: dali em diante, o gasto com a forma Dinheiro sai dela na hora, e a receita pode entrar nela. Saquei e Depositei movem o dinheiro entre o banco e a carteira, sem contar como gasto nem receita. O que tem data anterior ao valor informado não muda o saldo, porque já estava contado. Se não bater, informe o valor de novo: antes de guardar, o app mostra quanto falta ou sobra, e cada correção fica no histórico da carteira (quando, quanto faltou ou sobrou e quem corrigiu). Na importação do extrato, a linha de saque já sugere a transferência para a carteira, e a Projeção mostra a carteira junto com as contas. Saldo negativo avisa, sem impedir. Só você vê a sua carteira, a não ser que marque alguém em Quem pode lançar por você.',
  },
  {
    titulo: 'Conferir saldo',
    texto: 'Em Mais → Cartões e contas, Conferir saldo compara o que o app calcula com o saldo que o banco mostra. Informe o valor do banco: o app mostra a diferença antes de guardar, e a conferência fica registrada.',
  },
  {
    titulo: 'Estorno',
    texto: 'Quando o dinheiro de uma compra volta (devolução, cancelamento), abra a despesa e use Registrar estorno. O estorno fica ligado à compra, desconta o valor devolvido e aparece no extrato quando o banco o lança. Na revisão do extrato, um crédito pode ser ligado ao estorno da compra certa.',
  },
  {
    titulo: 'Compra paga por mais de um meio',
    texto: 'Uma compra paga em dois ou três meios (por exemplo, parte no cartão e parte no Pix) é lançada como um conjunto: informe quanto foi em cada meio e, se quiser, as parcelas de cada um. O total é a soma das partes, e cada parte mostra "parte 1 de 2". Se você já lançou as partes separadas, use Juntar com outra despesa na própria despesa ou na linha do extrato: a principal manda nos dados da compra. Um conjunto já acertado não pode ser editado em conjunto; corrija o valor ou cancele cada parte.',
  },
  {
    titulo: 'Corrigir o valor de uma despesa já acertada',
    texto: 'Se o banco cobrou valor diferente do lançado, na revisão do extrato você pode corrigir o valor: a despesa antiga é cancelada e uma nova, com o valor certo, a substitui. No próximo acerto aparece "era tal valor, agora tal". Vale para despesa à vista; em despesa parcelada, exclua e lance de novo.',
  },
  {
    titulo: 'Dívidas (consignado, banco e fatura)',
    texto: 'Em Mais → Dívidas, cadastre o que você recebeu, o número de parcelas e o valor de cada uma: o app mostra quanto vai de juros antes de salvar, quanto falta pagar e o total de juros do ano. A parcela vale como paga quando o vencimento chega, e você pode marcar ou desfazer à mão. A dívida é só sua. No vencimento, o juro de cada parcela vira uma despesa sua na categoria Juros e encargos, e some se você desmarcar a parcela; o principal nunca conta como gasto. Escolha o tipo: consignado (desconto em folha, sem conta) ou empréstimo do banco (a parcela sai de uma conta sua, e o juro fica nela). No empréstimo do banco, você pode dizer que os juros são de uma casa: eles viram despesa dela, na sua conta, e entram no acerto como pagos por você (o consignado fica sempre pessoal). Mude quando quiser, a menos que os juros já tenham entrado num acerto confirmado. A parcela do empréstimo do banco também aparece na projeção da conta. Na revisão do extrato, a entrada do dinheiro do empréstimo se marca como Crédito de dívida: não conta como receita e fica ligada à dívida. No empréstimo do banco, a saída da parcela se marca como Parcela de empréstimo: a parcela passa a valer como paga e o único gasto é o juro. Para pagar antes do prazo, abra a dívida e use Quitar antes do prazo: informe o dia e quanto pagou. Quitando tudo, as parcelas restantes são encerradas; quitando só uma parte, informe como o banco recalculou as parcelas que sobraram. O app mostra a economia, e o gasto é só o juro pago a mais que o principal quitado. Se errar, desfaça a quitação e registre de novo. No empréstimo do banco, a saída da quitação se marca, na revisão do extrato, como Parcela de empréstimo → Quitação. Parcelou a fatura do cartão? Cadastre como Parcelamento de fatura: escolha o cartão de crédito (e, se quiser, a fatura parcelada), o valor financiado (o que o banco parcelou, igual ao crédito do parcelamento na fatura, já sem a entrada) e, se o banco pediu, a entrada com a data dela (o banco a debita da sua conta corrente, ela volta como crédito na fatura e não entra na conta dos juros) e a data da primeira parcela na fatura. O juro de cada parcela vira despesa no cartão, e o principal não conta de novo, pois já estava na fatura. No extrato, o crédito do parcelamento, a entrada e a saída das parcelas se marcam como dívida (a entrada, que sai da conta corrente, na opção Entrada do parcelamento), igual ao empréstimo do banco. Na projeção, a fatura parcelada sai só pelo que não foi parcelado, a entrada sai da conta corrente na data informada e as parcelas entram nas faturas seguintes.',
  },
  {
    titulo: 'Relatórios',
    texto: 'Use os relatórios para acompanhar despesas por período, categoria e pessoa, além de consultar os fechamentos disponíveis.',
  },
  {
    titulo: 'Comprovantes',
    texto: 'O comprovante é de quem enviou. Por padrão só você vê o arquivo, e você pode compartilhar com a casa. Em Mais → Meus comprovantes está tudo o que você enviou, inclusive em casas de onde saiu, para ver, baixar e apagar para sempre. Quem administra a casa pode arquivar o que foi compartilhado, não apagar. O arquivo é guardado como está, com o que aparecer nele.',
  },
  {
    titulo: 'Convites',
    texto: 'Convide alguém pela área de casas. A pessoa poderá criar ou vincular sua conta e confirmar a entrada antes de participar.',
  },
] as const;

export default function AjudaScreen() {
  const { reabrir } = useOnboarding();
  const [instalar, setInstalar] = useState(false);
  // "Pronto, já instalei" só no iPhone ou iPad, pelo navegador
  const podeInstalar = aparelhoDesteNavegador() !== null && !abertoPeloAppInstalado();

  async function reverPrimeirosPassos() {
    await reabrir();
    router.push('/(app)/onboarding' as never);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.titulo}>Ajuda e como usar</Text>
      <Text style={styles.introducao}>
        Consulte os conceitos principais do Tenência e reveja os primeiros passos quando precisar.
      </Text>
      <Button label="Rever primeiros passos" variant="outline" onPress={reverPrimeirosPassos} />

      {SECOES.map((secao) => (
        <View key={secao.titulo} style={styles.card}>
          <Text style={styles.cardTitulo}>{secao.titulo}</Text>
          <Text style={styles.cardTexto}>{secao.texto}</Text>
        </View>
      ))}

      <View style={styles.card}>
        <Text style={styles.cardTitulo}>Instalar no iPhone</Text>
        <Text style={styles.cardTexto}>
          No iPhone e no iPad, dá para colocar o Tenência na tela de início: ele abre em tela cheia, como um app, sem as barras do navegador.
        </Text>
        <Button label="Como instalar" variant="outline" onPress={() => setInstalar(true)} />
      </View>
      <JanelaComoInstalar
        visivel={instalar}
        onFechar={() => setInstalar(false)}
        onJaInstalei={podeInstalar ? () => { guardarEscolhaDoCartao({ jaInstalei: true }); setInstalar(false); } : undefined}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { padding: 24, gap: 12 },
  titulo:       { color: cores.textoForte, fontSize: 24, fontWeight: '700' },
  introducao:   { color: cores.textoMedio, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  card:         { backgroundColor: cores.fundoSuave, borderRadius: raio.md, gap: 6, padding: 16 },
  cardTitulo:   { color: cores.textoForte, fontSize: 16, fontWeight: '600' },
  cardTexto:    { color: cores.textoMedio, fontSize: 14, lineHeight: 21 },
});
