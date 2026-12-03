package expo.modules.leitorqr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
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
private val LADOS = intArrayOf(1600, 2400, 1000)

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
    return resolvedor.openInputStream(endereco)?.use { BitmapFactory.decodeStream(it, null, opcoes) }
  }

  private fun procurar(foto: Bitmap): String? {
    val maior = max(foto.width, foto.height)
    for (lado in LADOS) {
      val escala = min(1f, lado.toFloat() / maior)
      val menor = if (escala < 1f) {
        Bitmap.createScaledBitmap(foto, (foto.width * escala).roundToInt(), (foto.height * escala).roundToInt(), true)
      } else foto
      val achado = ler(menor, 0, 0, menor.width, menor.height)
      if (menor !== foto) menor.recycle()
      if (achado != null) return achado
    }
    // nota comprida: o QR é pequeno diante da foto. Procura por pedaços que se
    // sobrepõem, no tamanho original.
    val largura = foto.width * 2 / 3
    val altura = foto.height * 2 / 5
    for (linha in 3 downTo 0) {
      for (coluna in 0..1) {
        val x = coluna * (foto.width - largura)
        val y = linha * (foto.height - altura) / 3
        ler(foto, x, y, largura, altura)?.let { return it }
      }
    }
    return null
  }

  private fun ler(foto: Bitmap, x: Int, y: Int, largura: Int, altura: Int): String? {
    val pontos = IntArray(largura * altura)
    foto.getPixels(pontos, 0, largura, x, y, largura, altura)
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
