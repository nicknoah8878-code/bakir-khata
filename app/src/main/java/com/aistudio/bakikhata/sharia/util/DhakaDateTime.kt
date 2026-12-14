package com.aistudio.bakikhata.sharia.util

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

object DhakaDateTime {
    val ZONE_ID: ZoneId = ZoneId.of("Asia/Dhaka")

    private val bnDigits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')
    private val bnWeekdays = listOf("সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার", "রবিবার")
    private val bnMonths = listOf(
        "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
        "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
    )

    fun bnToEnDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            val idx = bnDigits.indexOf(ch)
            sb.append(if (idx >= 0) ('0'.code + idx).toChar() else ch)
        }
        return sb.toString()
    }

    fun enToBnDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            sb.append(if (ch in '0'..'9') bnDigits[ch - '0'] else ch)
        }
        return sb.toString()
    }

    sealed class PhoneValidation {
        data class Valid(val normalized: String) : PhoneValidation()
        data class Invalid(val bengaliMessage: String) : PhoneValidation()
    }

    fun validateBangladeshPhone(raw: String, required: Boolean = true): PhoneValidation {
        val digits = bnToEnDigits(raw).trim().replace(Regex("[\\s\\-()]"), "")
        if (digits.isEmpty()) {
            return if (required) PhoneValidation.Invalid("মোবাইল নম্বর দেওয়া আবশ্যক")
            else PhoneValidation.Valid("")
        }
        if (!digits.all { it.isDigit() }) {
            return PhoneValidation.Invalid("মোবাইল নম্বরে শুধুমাত্র সংখ্যা লিখুন")
        }
        if (digits.length < 11) {
            return PhoneValidation.Invalid("মোবাইল নম্বর ১১ সংখ্যার কম হতে পারবে না")
        }
        if (digits.length > 11) {
            return PhoneValidation.Invalid("মোবাইল নম্বর ১১ সংখ্যার বেশি হতে পারবে না")
        }
        if (!digits.startsWith("01")) {
            return PhoneValidation.Invalid("বাংলাদেশি মোবাইল নম্বর অবশ্যই ০১ দিয়ে শুরু হতে হবে")
        }
        return PhoneValidation.Valid(digits)
    }

    fun todayEpochDay(): Long = LocalDate.now(ZONE_ID).toEpochDay()

    fun currentTimeText(): String = LocalTime.now(ZONE_ID).format(DateTimeFormatter.ofPattern("HH:mm"))

    fun formatReadableBn(epochDay: Long): String {
        val date = LocalDate.ofEpochDay(epochDay)
        val weekday = bnWeekdays[date.dayOfWeek.value - 1]
        val month = bnMonths[date.monthValue - 1]
        return "$weekday, ${enToBnDigits(date.dayOfMonth.toString())} $month ${enToBnDigits(date.year.toString())}"
    }

    fun parseFlexibleDate(raw: String): Long? {
        val clean = bnToEnDigits(raw).trim()
        return runCatching {
            when {
                Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(clean) -> LocalDate.parse(clean).toEpochDay()
                Regex("^\\d{1,2}/\\d{1,2}/\\d{4}$").matches(clean) -> {
                    val parts = clean.split("/").map { it.toInt() }
                    LocalDate.of(parts[2], parts[1], parts[0]).toEpochDay()
                }
                Regex("^\\d{8}$").matches(clean) -> {
                    val d = clean.substring(0, 2).toInt()
                    val m = clean.substring(2, 4).toInt()
                    val y = clean.substring(4, 8).toInt()
                    LocalDate.of(y, m, d).toEpochDay()
                }
                else -> null
            }
        }.getOrNull()
    }
}
