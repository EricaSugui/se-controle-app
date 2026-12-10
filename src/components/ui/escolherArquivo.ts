import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { medirNoAparelho, prepararFotoNoAparelho } from '@/src/components/ui/fotoNoAparelho';
import { tipoDoArquivo, tiposDoSeletor } from '@/src/utils/seletorArquivo';
import { escalaDaFoto } from '@/src/utils/reducaoFoto';
import { FOTO_INTEIRA, emPontos, girada, semAjuste, type Recorte } from '@/src/utils/recorte';
import type { ArquivoRecebido } from '@/src/utils/arquivoRecebido';

// Escolha de arquivo: na web (computador e PWA no iPhone) usa um
// <input type="file">; no app Android, o seletor de arquivos do aparelho
// (Downloads, Drive, galeria), sem pedir permissão de armazenamento, e a
// câmera do aparelho.

export type ArquivoEscolhido = {
  nome: string;
  tamanho: number;
  dataUrl: string;
  /** só no app, com prepararFoto: o QR achado na foto original (null: não há) */
  qr?: string | null;
};

// bem acima de qualquer limite de envio; só evita carregar na memória um vídeo escolhido por engano
const LIMITE_DE_LEITURA = 25 * 1024 * 1024;

/** Mostra a foto e devolve o recorte escolhido; null: a pessoa desistiu. */
export type PedirRecorte = (foto: { uri: string; largura: number; altura: number }) => Promise<Recorte | null>;

type Opcoes = {
  /** abre direto a câmera (foto da nota) */
  capturar?: boolean;
  /** no app: se for imagem, procura o QR e reduz antes de devolver */
  prepararFoto?: boolean;
  /** no app, com prepararFoto: false pula a procura do QR (padrão: procura) */
  procurarQr?: boolean;
  /** no app, com prepararFoto: pergunta o recorte da imagem antes de prepará-la */
  pedirRecorte?: PedirRecorte;
  /** no app: chamado depois da escolha, antes da preparação (que demora) */
  aoEscolher?: () => void;
  /** tipos MIME do seletor do app, quando os do `aceitar` não servem */
  tiposNoApp?: string[];
  /** no app: usa o arquivo que chegou pelo menu de compartilhar, sem abrir o seletor */
  recebido?: ArquivoRecebido | null;
};

export function escolherArquivo(aceitar: string, opcoes: Opcoes = {}): Promise<ArquivoEscolhido | null> {
  if (Platform.OS !== 'web' && opcoes.recebido) {
    const r = opcoes.recebido;
    // o arquivo é do app que compartilhou: lê, mas não apaga
    return lerEApagar(r.uri, r.nome, tipoDoArquivo(r.nome, r.tipo), r.tamanho ?? undefined, opcoes, false);
  }
  if (Platform.OS !== 'web') {
    return opcoes.capturar ? fotografar(opcoes) : escolherNoAparelho(opcoes.tiposNoApp ?? tiposDoSeletor(aceitar), opcoes);
  }
  return escolherNoNavegador(aceitar, opcoes.capturar);
}

/**
 * O seletor e a câmera deixam uma cópia no cache do app. Extrato e nota são
 * dados sensíveis: o conteúdo é lido para a memória e a cópia é apagada na
 * hora, qualquer que seja o resultado.
 */
async function lerEApagar(
  uri: string,
  nome: string,
  tipo: string,
  tamanhoInformado: number | undefined,
  opcoes: Opcoes,
  apagar = true
): Promise<ArquivoEscolhido | null> {
  const copia = new File(uri);
  try {
    const tamanho = tamanhoInformado ?? copia.size ?? 0;
    if (tamanho > LIMITE_DE_LEITURA) throw new Error('Arquivo grande demais para enviar.');
    const imagem = opcoes.prepararFoto && tipo.startsWith('image/');
    let recorte = FOTO_INTEIRA;
    if (imagem && opcoes.pedirRecorte) {
      // formato que o aparelho não abre fica sem prévia
      const medidas = await medirNoAparelho(uri).catch(() => null);
      if (medidas) {
        const escolha = await opcoes.pedirRecorte({ uri, ...medidas });
        if (!escolha) return null;
        recorte = escolha;
      }
    }
    opcoes.aoEscolher?.();
    if (imagem) {
      try {
        const foto = await prepararFotoNoAparelho(uri, recorte, opcoes.procurarQr ?? true);
        return { nome: nome.replace(/\.[^.]+$/, '') + '.jpg', ...foto };
      } catch (erro) {
        // quem recortou não pode ter a foto inteira enviada por engano
        if (!semAjuste(recorte)) throw erro;
        // formato que o aparelho não abre: segue o arquivo como veio
      }
    }
    return { nome, tamanho, dataUrl: `data:${tipo};base64,${await copia.base64()}` };
  } finally {
    try {
      if (apagar) copia.delete();
    } catch {
      // cópia já removida: nada a fazer
    }
  }
}

async function escolherNoAparelho(tipos: string[], opcoes: Opcoes): Promise<ArquivoEscolhido | null> {
  const resultado = await DocumentPicker.getDocumentAsync({ type: tipos, copyToCacheDirectory: true });
  if (resultado.canceled) return null;
  const a = resultado.assets[0];
  return lerEApagar(a.uri, a.name, tipoDoArquivo(a.name, a.mimeType), a.size, opcoes);
}

async function fotografar(opcoes: Opcoes): Promise<ArquivoEscolhido | null> {
  const permissao = await ImagePicker.requestCameraPermissionsAsync();
  if (!permissao.granted) {
    throw new Error('Para fotografar a nota, permita o uso da câmera nas configurações do aparelho.');
  }
  const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (resultado.canceled) return null;
  const a = resultado.assets[0];
  return lerEApagar(a.uri, 'foto.jpg', a.mimeType ?? 'image/jpeg', a.fileSize, opcoes);
}

function escolherNoNavegador(aceitar: string, capturar?: boolean): Promise<ArquivoEscolhido | null> {
  const doc = (globalThis as { document?: any }).document;
  if (!doc) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = aceitar;
    if (capturar) input.setAttribute('capture', 'environment');
    input.onchange = () => {
      const arquivo = input.files?.[0];
      if (!arquivo) {
        resolve(null);
        return;
      }
      const leitor = new (globalThis as any).FileReader();
      leitor.onload = () => resolve({ nome: arquivo.name, tamanho: arquivo.size, dataUrl: String(leitor.result) });
      leitor.onerror = () => reject(leitor.error ?? new Error('Não foi possível ler o arquivo'));
      leitor.readAsDataURL(arquivo);
    };
    input.click();
  });
}

const QUALIDADE = 0.85;
const LIMITE_SEM_REDUZIR = 1.5 * 1024 * 1024;

/**
 * Aplica o recorte e reduz foto grande antes de enviar (escalaDaFoto), JPEG a 85%. Foto
 * de celular costuma passar de 5 MB e nota legível não precisa disso. Só no
 * navegador; PDF, foto já pequena, formato que o navegador não decodifica
 * (HEIC fora do Safari) ou qualquer falha devolvem o arquivo como veio.
 */
export async function reduzirFoto(arquivo: ArquivoEscolhido, recorte: Recorte = FOTO_INTEIRA): Promise<ArquivoEscolhido> {
  const doc = (globalThis as { document?: any }).document;
  const tipo = arquivo.dataUrl.slice(5, arquivo.dataUrl.indexOf(';'));
  if (!doc || !/^image\/(jpeg|png|webp|heic|heif)$/.test(tipo)) return arquivo;
  try {
    const imagem = await decodificar(arquivo.dataUrl);
    const vista = girada(imagem.naturalWidth, imagem.naturalHeight, recorte.giro);
    const parte = emPontos(recorte, vista.largura, vista.altura);
    const inteira = semAjuste(recorte);
    const escala = escalaDaFoto(parte.largura, parte.altura);
    if (inteira && escala === 1 && arquivo.tamanho <= LIMITE_SEM_REDUZIR && tipo === 'image/jpeg') return arquivo;
    const canvas = doc.createElement('canvas');
    canvas.width = Math.round(parte.largura * escala);
    canvas.height = Math.round(parte.altura * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG com fundo transparente vira JPEG branco, não preto
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // coordenadas da imagem já girada, deslocadas para o canto do recorte
    ctx.scale(canvas.width / parte.largura, canvas.height / parte.altura);
    ctx.translate(vista.largura / 2 - parte.x, vista.altura / 2 - parte.y);
    ctx.rotate(((recorte.giro ?? 0) * Math.PI) / 180);
    ctx.drawImage(imagem, -imagem.naturalWidth / 2, -imagem.naturalHeight / 2);
    const dataUrl: string = canvas.toDataURL('image/jpeg', QUALIDADE);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const tamanho = Math.floor((base64.length * 3) / 4);
    if (inteira && tamanho >= arquivo.tamanho && tipo === 'image/jpeg') return arquivo; // não ajudou
    return { nome: arquivo.nome.replace(/\.[^.]+$/, '') + '.jpg', tamanho, dataUrl };
  } catch (erro) {
    if (!semAjuste(recorte)) throw erro;
    return arquivo;
  }
}

function decodificar(dataUrl: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const img = new (globalThis as any).Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('imagem não decodificada'));
    img.src = dataUrl;
  });
}

/** Na web: o recorte de uma imagem escolhida; null se desistiu. O que o navegador não abre vai inteiro. */
export async function recortarNoNavegador(arquivo: ArquivoEscolhido, pedir: PedirRecorte): Promise<Recorte | null> {
  if (!arquivo.dataUrl.startsWith('data:image/')) return FOTO_INTEIRA;
  const imagem = await decodificar(arquivo.dataUrl).catch(() => null);
  if (!imagem) return FOTO_INTEIRA;
  return pedir({ uri: arquivo.dataUrl, largura: imagem.naturalWidth, altura: imagem.naturalHeight });
}
