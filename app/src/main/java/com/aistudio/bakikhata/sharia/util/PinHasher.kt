package com.aistudio.bakikhata.sharia.util

import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

object PinHasher {
    private const val ITERATIONS = 120_000
    private const val KEY_LENGTH_BITS = 256
    private val random = SecureRandom()

    fun generateSalt(): String {
        val bytes = ByteArray(16)
        random.nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    fun hashPin(pin: String, saltHex: String): String {
        val normalized = DhakaDateTime.bnToEnDigits(pin).trim()
        val saltBytes = saltHex.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
        val spec = PBEKeySpec(normalized.toCharArray(), saltBytes, ITERATIONS, KEY_LENGTH_BITS)
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val derived = factory.generateSecret(spec).encoded
        return derived.joinToString("") { "%02x".format(it) }
    }

    fun verifyPin(pin: String, saltHex: String, expectedHash: String): Boolean {
        val actual = hashPin(pin, saltHex)
        return MessageDigest.isEqual(actual.toByteArray(), expectedHash.toByteArray())
    }

    fun generateRecoveryCodes(count: Int = 6): List<String> {
        val letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"
        val digits = "23456789"
        val allChars = letters + digits
        fun makeChunk(): String {
            val picked = mutableListOf(
                letters[random.nextInt(letters.length)],
                digits[random.nextInt(digits.length)],
                allChars[random.nextInt(allChars.length)],
                allChars[random.nextInt(allChars.length)]
            )
            picked.shuffle(random)
            return picked.joinToString("")
        }
        return (1..count).map { "BK-${makeChunk()}-${makeChunk()}" }
    }
}
