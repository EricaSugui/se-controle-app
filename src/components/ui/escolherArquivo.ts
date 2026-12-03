import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { prepararFotoNoAparelho } from '@/src/components/ui/fotoNoAparelho';
import { tipoDoArquivo, tiposDoSeletor } from '@/src/utils/seletorArquivo';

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

type Opcoes = {
  /** abre direto a câmera (foto da nota) */
  capturar?: boolean;
  /** no app: se for imagem, procura o QR e reduz antes de devolver */
  prepararFoto?: boolean;
  /** no app: chamado depois da escolha, antes da preparação (que demora) */
  aoEscolher?: () => void;
  /** tipos MIME do seletor do app, quando os do `aceitar` não servem */
  tiposNoApp?: string[];
};

export function escolherArquivo(aceitar: string, opcoes: Opcoes = {}): Promise<ArquivoEscolhido | null> {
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
async function lerEApagar(uri: string, nome: string, tipo: string, tamanhoInformado: number | undefined, opcoes: Opcoes): Promise<ArquivoEscolhido> {
  const copia = new File(uri);
  try {
    const tamanho = tamanhoInformado ?? copia.size ?? 0;
    if (tamanho > LIMITE_DE_LEITURA) throw new Error('Arquivo grande demais para enviar.');
    opcoes.aoEscolher?.();
    if (opcoes.prepararFoto && tipo.startsWith('image/')) {
      try {
        const foto = await prepararFotoNoAparelho(uri);
        return { nome: nome.replace(/\.[^.]+$/, '') + '.jpg', ...foto };
      } catch {
        // formato que o aparelho não abre: segue o arquivo como veio
      }
    }
    return { nome, tamanho, dataUrl: `data:${tipo};base64,${await copia.base64()}` };
  } finally {
    try {
      copia.delete();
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
  // allowsEditing: depois da foto vem o recorte (retângulo livre). Só o recorte é
  // enviado, e o que estava em volta da nota não sai do aparelho.
  const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false, allowsEditing: true });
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

const LADO_MAXIMO = 2000;
const QUALIDADE = 0.85;
const LIMITE_SEM_REDUZIR = 1.5 * 1024 * 1024;

/**
 * Reduz foto grande antes de enviar: lado maior de 2000 px, JPEG a 85%. Foto
 * de celular costuma passar de 5 MB e nota legível não precisa disso. Só no
 * navegador; PDF, foto já pequena, formato que o navegador não decodifica
 * (HEIC fora do Safari) ou qualquer falha devolvem o arquivo como veio.
 */
export async function reduzirFoto(arquivo: ArquivoEscolhido): Promise<ArquivoEscolhido> {
  const doc = (globalThis as { document?: any }).document;
  const tipo = arquivo.dataUrl.slice(5, arquivo.dataUrl.indexOf(';'));
  if (!doc || !/^image\/(jpeg|png|webp|heic|heif)$/.test(tipo)) return arquivo;
  try {
    const imagem = await new Promise<any>((resolve, reject) => {
      const img = new (globalThis as any).Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('imagem não decodificada'));
      img.src = arquivo.dataUrl;
    });
    const lado = Math.max(imagem.naturalWidth, imagem.naturalHeight);
    if (lado <= LADO_MAXIMO && arquivo.tamanho <= LIMITE_SEM_REDUZIR && tipo === 'image/jpeg') return arquivo;
    const escala = Math.min(1, LADO_MAXIMO / lado);
    const canvas = doc.createElement('canvas');
    canvas.width = Math.round(imagem.naturalWidth * escala);
    canvas.height = Math.round(imagem.naturalHeight * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG com fundo transparente vira JPEG branco, não preto
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    const dataUrl: string = canvas.toDataURL('image/jpeg', QUALIDADE);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const tamanho = Math.floor((base64.length * 3) / 4);
    if (tamanho >= arquivo.tamanho && tipo === 'image/jpeg') return arquivo; // não ajudou
    return { nome: arquivo.nome.replace(/\.[^.]+$/, '') + '.jpg', tamanho, dataUrl };
  } catch {
    return arquivo;
  }
}
