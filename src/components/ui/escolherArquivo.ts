import { Platform } from 'react-native';

// Escolha de arquivo sem dependência nativa: na web (computador e PWA no
// iPhone) usa um <input type="file">. No app Android ainda não há seletor:
// ele pediria um módulo nativo (expo-document-picker) e um build novo.

export const podeEscolherArquivo = Platform.OS === 'web';

export type ArquivoEscolhido = { nome: string; tamanho: number; dataUrl: string };

export function escolherArquivo(aceitar: string): Promise<ArquivoEscolhido | null> {
  const doc = (globalThis as { document?: any }).document;
  if (!podeEscolherArquivo || !doc) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept = aceitar;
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
