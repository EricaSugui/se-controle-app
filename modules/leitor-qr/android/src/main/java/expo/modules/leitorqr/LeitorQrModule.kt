package expo.modules.leitorqr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Lado maior carregado na memória: acima disto a foto é lida pela metade. */
private const val LADO_MAXIMO = 4096

/** Tamanhos (lado maior) tentados na foto inteira: cada um acerta em casos diferentes. */
private val LADOS = intArrayOf(1600, 2400, 800, 1000)

/** Lado maior de cada pedaço na busca por partes: reduzido, o QR fica mais limpo. */
private const val LADO_DO_PEDACO = 800

private val DICAS = mapOf(
  DecodeHintType.TRY_HARDER to true,
  DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE),
)

/** Procura um QR numa foto do aparelho. Nada sai do aparelho. */
class LeitorQrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LeitorQr")

    AsyncFunction("lerDaImagem") { uri: String ->
      val foto = abrir(uri)
      if (foto == null) null else procurar(foto).also { foto.recycle() }
    }
  }

  private fun abrir(uri: String): Bitmap? {
    val endereco = Uri.parse(uri)
    val resolvedor = appContext.reactContext?.contentResolver ?: return null
    val medidas = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolvedor.openInputStream(endereco)?.use { BitmapFactory.decodeStream(it, null, medidas) }
    var amostra = 1
    while (max(medidas.outWidth, medidas.outHeight) / amostra > LADO_MAXIMO) amostra *= 2
    val opcoes = BitmapFactory.Options().apply {
      inSampleSize = amostra
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    val gravada = resolvedor.openInputStream(endereco)?.use { BitmapFactory.decodeStream(it, null, opcoes) } ?: return null
    val orientacao = resolvedor.openInputStream(endereco)?.use {
      ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    }
    return endireitar(gravada, orientacao)
  }

  /**
   * A câmera costuma gravar a foto deitada e anotar o giro nos metadados. Sem
   * girar, o "de baixo para cima" da busca começaria pelo lado da nota.
   */
  private fun endireitar(foto: Bitmap, orientacao: Int?): Bitmap {
    val graus = when (orientacao) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> return foto
    }
    return girar(foto, graus).also { if (it !== foto) foto.recycle() }
  }

  private fun girar(imagem: Bitmap, graus: Float): Bitmap =
    Bitmap.createBitmap(imagem, 0, 0, imagem.width, imagem.height, Matrix().apply { postRotate(graus) }, true)

  private fun procurar(foto: Bitmap): String? {
    for (lado in LADOS) {
      reduzir(foto, lado) { ler(it) }?.let { return it }
    }
    // a localização do QR varia com o giro da imagem: vale tentar de lado
    for (graus in floatArrayOf(90f, 270f)) {
      reduzir(foto, LADOS[0]) { menor ->
        val girada = girar(menor, graus)
        ler(girada).also { girada.recycle() }
      }?.let { return it }
    }
    // nota comprida ou fundo com textura: o QR é pequeno diante da foto. Procura em
    // pedaços de meia largura por um terço da altura, com metade de sobreposição,
    // começando de baixo (onde o QR costuma estar).
    val largura = foto.width / 2
    val altura = foto.height / 3
    for (linha in 4 downTo 0) {
      for (coluna in 0..2) {
        val pedaco = Bitmap.createBitmap(foto, coluna * (foto.width - largura) / 2, linha * (foto.height - altura) / 4, largura, altura)
        val achado = reduzir(pedaco, LADO_DO_PEDACO) { ler(it) } ?: ler(pedaco)
        if (pedaco !== foto) pedaco.recycle()
        if (achado != null) return achado
      }
    }
    return null
  }

  /** Aplica a leitura a uma cópia reduzida (ou à própria imagem, se já couber). */
  private fun reduzir(imagem: Bitmap, lado: Int, leitura: (Bitmap) -> String?): String? {
    val escala = min(1f, lado.toFloat() / max(imagem.width, imagem.height))
    if (escala >= 1f) return leitura(imagem)
    val menor = Bitmap.createScaledBitmap(imagem, (imagem.width * escala).roundToInt(), (imagem.height * escala).roundToInt(), true)
    return leitura(menor).also { if (menor !== imagem) menor.recycle() }
  }

  private fun ler(imagem: Bitmap): String? {
    val largura = imagem.width
    val altura = imagem.height
    val pontos = IntArray(largura * altura)
    imagem.getPixels(pontos, 0, largura, 0, 0, largura, altura)
    val luz = RGBLuminanceSource(largura, altura, pontos)
    for (binario in listOf(HybridBinarizer(luz), GlobalHistogramBinarizer(luz))) {
      try {
        return QRCodeReader().decode(BinaryBitmap(binario), DICAS).text
      } catch (e: ReaderException) {
        // não achou deste jeito: tenta o próximo
      }
    }
    return null
  }
}
