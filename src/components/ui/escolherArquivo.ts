import { Platform } from 'react-native';

// Escolha de arquivo sem dependência nativa: na web (computador e PWA no
// iPhone) usa um <input type="file">. No app Android ainda não há seletor:
// ele pediria um módulo nativo (expo-document-picker) e um build novo.

export const podeEscolherArquivo = Platform.OS === 'web';

export type ArquivoEscolhido = { nome: string; tamanho: number; dataUrl: string };

/**
 * capturar: no celular, abre direto a câmera traseira (foto da nota). No
 * computador o atributo é ignorado e abre o seletor de arquivos.
 */
export function escolherArquivo(aceitar: string, opcoes: { capturar?: boolean } = {}): Promise<ArquivoEscolhido | null> {
  const doc = (globalThis as { document?: any }).document;
  if (!podeEscolherArquivo || !doc) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = aceitar;
    if (opcoes.capturar) input.setAttribute('capture', 'environment');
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
