package com.aistudio.bakikhata.sharia.data.repository

import androidx.room.withTransaction
import com.aistudio.bakikhata.sharia.data.local.*
import com.aistudio.bakikhata.sharia.util.DhakaDateTime
import com.aistudio.bakikhata.sharia.util.PinHasher
import java.util.UUID

class LedgerRepository(private val db: AppDatabase) {

    suspend fun registerAccount(
        name: String,
        businessName: String,
        rawPhone: String,
        pin: String,
        confirmPin: String
    ): Result<Pair<LocalAccountEntity, List<String>>> {
        if (name.trim().isEmpty()) {
            return Result.failure(IllegalArgumentException("আপনার নাম দেওয়া আবশ্যক"))
        }
        val phoneVal = DhakaDateTime.validateBangladeshPhone(rawPhone, true)
        if (phoneVal is DhakaDateTime.PhoneValidation.Invalid) {
            return Result.failure(IllegalArgumentException(phoneVal.bengaliMessage))
        }
        val phone = (phoneVal as DhakaDateTime.PhoneValidation.Valid).normalized
        val cleanPin = DhakaDateTime.bnToEnDigits(pin).trim()
        val cleanConfirm = DhakaDateTime.bnToEnDigits(confirmPin).trim()
        if (!Regex("^\\d{4}$").matches(cleanPin)) {
            return Result.failure(IllegalArgumentException("পিন অবশ্যই ৪ ডিজিটের (৪টি সংখ্যা) হতে হবে"))
        }
        if (cleanPin != cleanConfirm) {
            return Result.failure(IllegalArgumentException("দুটি পিন একরকম হয়নি!"))
        }
        if (db.accountDao().getByPhone(phone) != null) {
            return Result.failure(IllegalStateException("এই মোবাইল নম্বর দিয়ে আগেই একটি অ্যাকাউন্ট খোলা হয়েছে"))
        }

        val now = System.currentTimeMillis()
        val salt = PinHasher.generateSalt()
        val hash = PinHasher.hashPin(cleanPin, salt)
        val recoveryCodes = PinHasher.generateRecoveryCodes()
        val account = LocalAccountEntity(
            id = "acct_${UUID.randomUUID().toString().replace("-", "").take(12)}",
            name = name.trim(),
            phone = phone,
            businessName = businessName.trim().ifEmpty { "${name.trim()}-এর দোকান" },
            pinHash = hash,
            pinSalt = salt,
            recoveryCodesCsv = recoveryCodes.joinToString(","),
            createdAtMillis = now,
            updatedAtMillis = now
        )
        db.accountDao().insert(account)
        return Result.success(account to recoveryCodes)
    }

    suspend fun login(rawPhone: String, pin: String): Result<LocalAccountEntity> {
        val phoneVal = DhakaDateTime.validateBangladeshPhone(rawPhone, true)
        if (phoneVal is DhakaDateTime.PhoneValidation.Invalid) {
            return Result.failure(IllegalArgumentException(phoneVal.bengaliMessage))
        }
        val phone = (phoneVal as DhakaDateTime.PhoneValidation.Valid).normalized
        val account = db.accountDao().getByPhone(phone)
            ?: return Result.failure(IllegalArgumentException("ভুল মোবাইল নম্বর অথবা ৪ ডিজিটের পিন!"))

        val now = System.currentTimeMillis()
        if (account.lockedUntilMillis > now) {
            val mins = ((account.lockedUntilMillis - now) / 60_000L) + 1
            return Result.failure(IllegalStateException("অ্যাকাউন্ট সাময়িকভাবে লক আছে। $mins মিনিট পর চেষ্টা করুন।"))
        }

        val cleanPin = DhakaDateTime.bnToEnDigits(pin).trim()
        if (!PinHasher.verifyPin(cleanPin, account.pinSalt, account.pinHash)) {
            val nextFail = account.failedAttempts + 1
            val lockUntil = if (nextFail >= 5) now + 5 * 60_000L else 0L
            db.accountDao().update(
                account.copy(
                    failedAttempts = if (nextFail >= 5) 0 else nextFail,
                    lockedUntilMillis = lockUntil,
                    updatedAtMillis = now
                )
            )
            return Result.failure(IllegalArgumentException("ভুল পিন! আবার চেষ্টা করুন"))
        }

        val ensuredCodes = account.recoveryCodesCsv.ifBlank { PinHasher.generateRecoveryCodes().joinToString(",") }
        val updated = account.copy(
            failedAttempts = 0,
            lockedUntilMillis = 0L,
            recoveryCodesCsv = ensuredCodes,
            updatedAtMillis = now
        )
        db.accountDao().update(updated)
        return Result.success(updated)
    }

    suspend fun restoreSessionByPhone(phone: String): LocalAccountEntity? = db.accountDao().getByPhone(phone)

    suspend fun updateProfile(account: LocalAccountEntity, name: String, businessName: String): LocalAccountEntity {
        val updated = account.copy(
            name = name.trim().ifEmpty { account.name },
            businessName = businessName.trim().ifEmpty { account.businessName },
            updatedAtMillis = System.currentTimeMillis()
        )
        db.accountDao().update(updated)
        return updated
    }

    suspend fun regenerateRecoveryCodes(account: LocalAccountEntity): LocalAccountEntity {
        val now = System.currentTimeMillis()
        val updated = account.copy(
            recoveryCodesCsv = PinHasher.generateRecoveryCodes().joinToString(","),
            updatedAtMillis = now
        )
        db.accountDao().update(updated)
        return updated
    }

    suspend fun recoverPinWithCode(
        rawPhone: String,
        code: String,
        newPin: String,
        confirmPin: String
    ): Result<LocalAccountEntity> {
        val phoneVal = DhakaDateTime.validateBangladeshPhone(rawPhone, true)
        if (phoneVal is DhakaDateTime.PhoneValidation.Invalid) {
            return Result.failure(IllegalArgumentException(phoneVal.bengaliMessage))
        }
        val phone = (phoneVal as DhakaDateTime.PhoneValidation.Valid).normalized
        val cleanPin = DhakaDateTime.bnToEnDigits(newPin).trim()
        val cleanConfirm = DhakaDateTime.bnToEnDigits(confirmPin).trim()
        if (!Regex("^\\d{4}$").matches(cleanPin)) {
            return Result.failure(IllegalArgumentException("নতুন পিন অবশ্যই ৪ ডিজিটের (৪টি সংখ্যা) হতে হবে"))
        }
        if (cleanPin != cleanConfirm) {
            return Result.failure(IllegalArgumentException("দুটি পিন একরকম হয়নি!"))
        }
        val account = db.accountDao().getByPhone(phone)
            ?: return Result.failure(IllegalArgumentException("এই মোবাইল নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি"))

        val cleanCode = code.trim().uppercase()
        val codes = account.recoveryCodesCsv.split(",").map { it.trim().uppercase() }.filter { it.isNotEmpty() }
        if (cleanCode !in codes) {
            return Result.failure(IllegalArgumentException("রিকভারি কোডটি সঠিক নয় বা ইতিমধ্যে ব্যবহৃত হয়েছে"))
        }
        val remaining = codes.filter { it != cleanCode }.ifEmpty { PinHasher.generateRecoveryCodes() }
        val newSalt = PinHasher.generateSalt()
        val newHash = PinHasher.hashPin(cleanPin, newSalt)
        val updated = account.copy(
            pinSalt = newSalt,
            pinHash = newHash,
            failedAttempts = 0,
            lockedUntilMillis = 0L,
            recoveryCodesCsv = remaining.joinToString(","),
            updatedAtMillis = System.currentTimeMillis()
        )
        db.accountDao().update(updated)
        return Result.success(updated)
    }

    suspend fun saveCustomer(
        ownerId: String,
        id: String? = null,
        name: String,
        rawPhone: String,
        rawWhatsapp: String,
        address: String,
        note: String
    ): Result<CustomerEntity> {
        if (name.trim().isEmpty()) {
            return Result.failure(IllegalArgumentException("কাস্টমারের নাম দেওয়া আবশ্যক"))
        }
        val phoneVal = DhakaDateTime.validateBangladeshPhone(rawPhone, false)
        if (phoneVal is DhakaDateTime.PhoneValidation.Invalid) {
            return Result.failure(IllegalArgumentException(phoneVal.bengaliMessage))
        }
        val phone = (phoneVal as DhakaDateTime.PhoneValidation.Valid).normalized
        val waVal = DhakaDateTime.validateBangladeshPhone(rawWhatsapp.ifBlank { phone }, false)
        if (waVal is DhakaDateTime.PhoneValidation.Invalid) {
            return Result.failure(IllegalArgumentException(waVal.bengaliMessage))
        }
        val waPhone = (waVal as DhakaDateTime.PhoneValidation.Valid).normalized
        val now = System.currentTimeMillis()
        val existing = id?.let { db.customerDao().getById(it) }
        val entity = CustomerEntity(
            id = existing?.id ?: "cust_${UUID.randomUUID().toString().replace("-", "").take(12)}",
            ownerId = ownerId,
            name = name.trim(),
            nameNormalized = name.trim().lowercase(),
            phone = phone,
            whatsappPhone = waPhone,
            photoUri = existing?.photoUri ?: "",
            address = address.trim(),
            note = note.trim(),
            createdAtMillis = existing?.createdAtMillis ?: now,
            updatedAtMillis = now,
            isDeleted = false,
            deletedAtMillis = 0L
        )
        db.customerDao().upsert(entity)
        return Result.success(entity)
    }

    suspend fun softDeleteCustomer(customerId: String) {
        val c = db.customerDao().getById(customerId) ?: return
        val now = System.currentTimeMillis()
        db.customerDao().upsert(c.copy(isDeleted = true, deletedAtMillis = now, updatedAtMillis = now))
    }

    suspend fun restoreCustomer(customerId: String) {
        val c = db.customerDao().getById(customerId) ?: return
        val now = System.currentTimeMillis()
        db.customerDao().upsert(c.copy(isDeleted = false, deletedAtMillis = 0L, updatedAtMillis = now))
    }

    suspend fun addDue(
        ownerId: String,
        customerId: String,
        amountPaisa: Long,
        txDateEpochDay: Long,
        txTimeText: String,
        repaymentDateEpochDay: Long,
        description: String,
        requestToken: String = UUID.randomUUID().toString()
    ): LedgerTransactionEntity = db.withTransaction {
        db.transactionDao().findByRequestToken(requestToken)?.let { return@withTransaction it }

        val now = System.currentTimeMillis()
        val dueId = "due_${UUID.randomUUID().toString().replace("-", "").take(12)}"
        val txId = "tx_${UUID.randomUUID().toString().replace("-", "").take(12)}"
        val txCode = "BK-D-${now.toString().takeLast(6)}"

        val currentDue = db.dueEntryDao().getActiveForCustomerSync(customerId).sumOf { it.remainingAmount }
        val dueEntry = DueEntryEntity(
            id = dueId,
            ownerId = ownerId,
            customerId = customerId,
            originalAmount = amountPaisa,
            remainingAmount = amountPaisa,
            dueDateEpochDay = txDateEpochDay,
            dueTimeText = txTimeText,
            repaymentDateEpochDay = repaymentDateEpochDay,
            description = description.ifBlank { "বাকি" },
            createdAtMillis = now,
            updatedAtMillis = now
        )
        db.dueEntryDao().upsert(dueEntry)

        val tx = LedgerTransactionEntity(
            id = txId,
            ownerId = ownerId,
            transactionCode = txCode,
            customerId = customerId,
            dueId = dueId,
            type = TransactionType.DUE_ADD.name,
            amount = amountPaisa,
            category = "বাকি",
            balanceBefore = currentDue,
            balanceAfter = currentDue + amountPaisa,
            txDateEpochDay = txDateEpochDay,
            txTimeText = txTimeText,
            repaymentDateEpochDay = repaymentDateEpochDay,
            description = description.ifBlank { "বাকি দেওয়া" },
            requestToken = requestToken,
            createdAtMillis = now,
            updatedAtMillis = now
        )
        db.transactionDao().upsert(tx)
        tx
    }

    suspend fun receivePayment(
        ownerId: String,
        customerId: String,
        amountPaisa: Long,
        txDateEpochDay: Long,
        txTimeText: String,
        description: String,
        nextRepaymentDateEpochDay: Long? = null,
        requestToken: String = UUID.randomUUID().toString()
    ): LedgerTransactionEntity = db.withTransaction {
        db.transactionDao().findByRequestToken(requestToken)?.let { return@withTransaction it }

        val now = System.currentTimeMillis()
        val txId = "tx_${UUID.randomUUID().toString().replace("-", "").take(12)}"
        val txCode = "BK-P-${now.toString().takeLast(6)}"
        val receiptNo = "RCP-${now.toString().takeLast(7)}"

        val activeDues = db.dueEntryDao().getActiveForCustomerSync(customerId).filter { it.remainingAmount > 0 }
        val currentDue = activeDues.sumOf { it.remainingAmount }
        val afterDue = (currentDue - amountPaisa).coerceAtLeast(0L)

        val tx = LedgerTransactionEntity(
            id = txId,
            ownerId = ownerId,
            transactionCode = txCode,
            receiptNumber = receiptNo,
            customerId = customerId,
            type = TransactionType.PAYMENT_RECEIVE.name,
            amount = amountPaisa,
            category = "পরিশোধ",
            balanceBefore = currentDue,
            balanceAfter = afterDue,
            txDateEpochDay = txDateEpochDay,
            txTimeText = txTimeText,
            description = description.ifBlank { "বাকি পরিশোধ" },
            requestToken = requestToken,
            createdAtMillis = now,
            updatedAtMillis = now
        )
        db.transactionDao().upsert(tx)

        var remaining = amountPaisa
        val allocations = mutableListOf<PaymentAllocationEntity>()
        val updatedDues = mutableListOf<DueEntryEntity>()
        for (due in activeDues) {
            val nextRem = if (remaining > 0L) {
                val take = minOf(remaining, due.remainingAmount)
                remaining -= take
                allocations += PaymentAllocationEntity(
                    id = "alloc_${tx.id}_${due.id}",
                    ownerId = ownerId,
                    paymentTransactionId = tx.id,
                    dueEntryId = due.id,
                    allocatedAmount = take
                )
                due.remainingAmount - take
            } else {
                due.remainingAmount
            }
            val nextDate = if (nextRem > 0L && nextRepaymentDateEpochDay != null && nextRepaymentDateEpochDay > 0L) {
                nextRepaymentDateEpochDay
            } else {
                due.repaymentDateEpochDay
            }
            updatedDues += due.copy(
                remainingAmount = nextRem,
                repaymentDateEpochDay = nextDate,
                lastNotifiedEpochDay = if (nextDate != due.repaymentDateEpochDay) 0L else due.lastNotifiedEpochDay,
                updatedAtMillis = now
            )
        }
        db.dueEntryDao().upsertAll(updatedDues)
        if (allocations.isNotEmpty()) db.allocationDao().upsertAll(allocations)
        tx
    }

    suspend fun updateCustomerRemainingDueDate(customerId: String, newEpochDay: Long) = db.withTransaction {
        val now = System.currentTimeMillis()
        val openDues = db.dueEntryDao().getActiveForCustomerSync(customerId).filter { it.remainingAmount > 0L }
        if (openDues.isNotEmpty()) {
            db.dueEntryDao().upsertAll(
                openDues.map { it.copy(repaymentDateEpochDay = newEpochDay, lastNotifiedEpochDay = 0L, updatedAtMillis = now) }
            )
        }
    }

    suspend fun addCashEntry(
        ownerId: String,
        type: TransactionType,
        amountPaisa: Long,
        category: String,
        txDateEpochDay: Long,
        txTimeText: String,
        description: String
    ): LedgerTransactionEntity {
        val now = System.currentTimeMillis()
        val prefix = if (type == TransactionType.CASH_IN) "BK-IN" else "BK-EX"
        val tx = LedgerTransactionEntity(
            id = "tx_${UUID.randomUUID().toString().replace("-", "").take(12)}",
            ownerId = ownerId,
            transactionCode = "$prefix-${now.toString().takeLast(6)}",
            type = type.name,
            amount = amountPaisa,
            category = category.ifBlank { "অন্যান্য" },
            txDateEpochDay = txDateEpochDay,
            txTimeText = txTimeText,
            description = description,
            requestToken = UUID.randomUUID().toString(),
            createdAtMillis = now,
            updatedAtMillis = now
        )
        db.transactionDao().upsert(tx)
        return tx
    }

    suspend fun cancelTransaction(txId: String) = db.withTransaction {
        val tx = db.transactionDao().getById(txId) ?: return@withTransaction
        val now = System.currentTimeMillis()
        db.transactionDao().upsert(tx.copy(isCancelled = true, cancelledAtMillis = now, updatedAtMillis = now))
        if (tx.dueId.isNotEmpty()) {
            db.dueEntryDao().getById(tx.dueId)?.let { due ->
                db.dueEntryDao().upsert(due.copy(isCancelled = true, cancelledAtMillis = now, updatedAtMillis = now))
            }
        } else if (tx.type == TransactionType.PAYMENT_RECEIVE.name && tx.customerId.isNotEmpty()) {
            val allAllocs = db.allocationDao().getAllSync().filter { it.paymentTransactionId == tx.id }
            for (alloc in allAllocs) {
                db.dueEntryDao().getById(alloc.dueEntryId)?.let { due ->
                    val restored = (due.remainingAmount + alloc.allocatedAmount).coerceAtMost(due.originalAmount)
                    db.dueEntryDao().upsert(due.copy(remainingAmount = restored, updatedAtMillis = now))
                }
            }
        }
    }

    suspend fun restoreTransaction(txId: String) = db.withTransaction {
        val tx = db.transactionDao().getById(txId) ?: return@withTransaction
        val now = System.currentTimeMillis()
        db.transactionDao().upsert(tx.copy(isCancelled = false, cancelledAtMillis = 0L, updatedAtMillis = now))
        if (tx.dueId.isNotEmpty()) {
            db.dueEntryDao().getById(tx.dueId)?.let { due ->
                db.dueEntryDao().upsert(due.copy(isCancelled = false, cancelledAtMillis = 0L, updatedAtMillis = now))
            }
        }
    }
}
