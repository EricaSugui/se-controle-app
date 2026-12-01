import jsQR from 'jsqr';

// Lê um QR code dentro de uma foto, no navegador (canvas + jsQR, JavaScript
// puro, sem enviar nada a ninguém). Só na web, que é onde o app escolhe
// arquivos. Tenta alguns tamanhos: o QR de uma nota inteira fotografada é
// pequeno, e cada escala acerta em casos diferentes.

const LADOS = [1600, 2400, 1000, 700];

export async function lerQrDaImagem(dataUrl: string): Promise<string | null> {
  const doc = (globalThis as { document?: any }).document;
  if (!doc || !/^data:image\//.test(dataUrl)) return null;
  try {
    const imagem = await new Promise<any>((resolve, reject) => {
      const img = new (globalThis as any).Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('imagem não decodificada'));
      img.src = dataUrl;
    });
    const maior = Math.max(imagem.naturalWidth, imagem.naturalHeight);
    for (const lado of LADOS) {
      if (lado > maior * 1.5) continue; // não ampliar demais
      const escala = lado / maior;
      const canvas = doc.createElement('canvas');
      canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
      canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
      const dados = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const achado = jsQR(dados.data, dados.width, dados.height, { inversionAttempts: 'attemptBoth' });
      if (achado?.data) return achado.data;
    }
    return null;
  } catch {
    return null;
  }
}
