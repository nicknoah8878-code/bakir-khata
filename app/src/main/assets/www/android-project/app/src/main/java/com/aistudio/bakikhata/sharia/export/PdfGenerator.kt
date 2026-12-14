package com.aistudio.bakikhata.sharia.export

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.aistudio.bakikhata.sharia.R
import com.aistudio.bakikhata.sharia.data.local.CustomerEntity
import com.aistudio.bakikhata.sharia.data.local.LedgerTransactionEntity
import com.aistudio.bakikhata.sharia.util.DhakaDateTime
import java.io.File
import java.io.FileOutputStream

object PdfGenerator {
    private const val PAGE_WIDTH = 595
    private const val PAGE_HEIGHT = 842

    fun generatePaymentReceiptPdf(
        context: Context,
        businessName: String,
        ownerPhone: String,
        customer: CustomerEntity,
        tx: LedgerTransactionEntity
    ): File {
        val font = ResourcesCompat.getFont(context, R.font.hind_siliguri) ?: Typeface.DEFAULT
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, 1).create()
        val page = doc.startPage(pageInfo)
        val canvas: Canvas = page.canvas

        val headerPaint = Paint().apply { color = Color.parseColor("#133A63") }
        canvas.drawRect(0f, 0f, PAGE_WIDTH.toFloat(), 110f, headerPaint)

        val titlePaint = TextPaint().apply {
            typeface = Typeface.create(font, Typeface.BOLD)
            textSize = 22f
            color = Color.WHITE
            isAntiAlias = true
        }
        canvas.drawText("বাকির খাতা (Baki Khata)", 32f, 44f, titlePaint)

        val subPaint = TextPaint().apply {
            typeface = font
            textSize = 13f
            color = Color.parseColor("#C7E0FA")
            isAntiAlias = true
        }
        canvas.drawText("$businessName · মোবাইল: ${DhakaDateTime.enToBnDigits(ownerPhone)}", 32f, 70f, subPaint)
        canvas.drawText("টাকা পরিশোধের রসিদ", 32f, 92f, subPaint)

        val bodyPaint = TextPaint().apply {
            typeface = font
            textSize = 14f
            color = Color.parseColor("#0F172A")
            isAntiAlias = true
        }

        fun fmtPaisa(p: Long): String {
            val whole = p / 100
            val frac = p % 100
            val txt = if (frac == 0L) whole.toString() else "$whole.${frac.toString().padStart(2, '0')}"
            return DhakaDateTime.enToBnDigits(txt)
        }

        val lines = listOf(
            "রসিদ নম্বর: ${tx.receiptNumber.ifEmpty { tx.transactionCode }}",
            "লেনদেন আইডি: ${tx.transactionCode}",
            "কাস্টমারের নাম: ${customer.name}",
            "মোবাইল নম্বর: ${DhakaDateTime.enToBnDigits(customer.phone)}",
            "তারিখ: ${DhakaDateTime.formatReadableBn(tx.txDateEpochDay)} (${DhakaDateTime.enToBnDigits(tx.txTimeText)})",
            "পূর্বের বাকি: ৳ ${fmtPaisa(tx.balanceBefore)}",
            "পরিশোধিত টাকা: ৳ ${fmtPaisa(tx.amount)}",
            "অবশিষ্ট বাকি: ৳ ${fmtPaisa(tx.balanceAfter)}",
            "বিবরণ: ${tx.description.ifEmpty { "নগদ পরিশোধ" }}",
            "",
            "ধন্যবাদ! তৈরি করেছেন: শাহারিয়া"
        ).joinToString("\n\n")

        val layout = StaticLayout.Builder.obtain(lines, 0, lines.length, bodyPaint, PAGE_WIDTH - 64)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .build()

        canvas.save()
        canvas.translate(32f, 140f)
        layout.draw(canvas)
        canvas.restore()

        doc.finishPage(page)

        val dir = File(context.cacheDir, "receipts").apply { mkdirs() }
        val file = File(dir, "${tx.receiptNumber.ifEmpty { tx.transactionCode }}.pdf")
        FileOutputStream(file).use { doc.writeTo(it) }
        doc.close()
        return file
    }
}
