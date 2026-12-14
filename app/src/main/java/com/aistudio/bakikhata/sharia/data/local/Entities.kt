package com.aistudio.bakikhata.sharia.data.local

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

enum class TransactionType {
    DUE_ADD,
    PAYMENT_RECEIVE,
    CASH_IN,
    CASH_OUT,
    EXPENSE
}

@Entity(tableName = "local_accounts", indices = [Index(value = ["phone"], unique = true)])
data class LocalAccountEntity(
    @PrimaryKey val id: String,
    val name: String,
    val phone: String,
    val businessName: String,
    val shopPhotoUri: String = "",
    val pinHash: String,
    val pinSalt: String,
    val failedAttempts: Int = 0,
    val lockedUntilMillis: Long = 0L,
    val firebaseUid: String? = null,
    val recoveryCodesCsv: String = "",
    val createdAtMillis: Long,
    val updatedAtMillis: Long
)

@Entity(
    tableName = "customers",
    indices = [Index("nameNormalized"), Index("phone"), Index("isDeleted")]
)
data class CustomerEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val name: String,
    val nameNormalized: String,
    val phone: String = "",
    val whatsappPhone: String = "",
    val photoUri: String = "",
    val address: String = "",
    val note: String = "",
    val createdAtMillis: Long,
    val updatedAtMillis: Long,
    val isDeleted: Boolean = false,
    val deletedAtMillis: Long = 0L
)

@Entity(
    tableName = "due_entries",
    foreignKeys = [
        ForeignKey(
            entity = CustomerEntity::class,
            parentColumns = ["id"],
            childColumns = ["customerId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("customerId"), Index("repaymentDateEpochDay")]
)
data class DueEntryEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val customerId: String,
    val originalAmount: Long, // stored in paisa (100 = 1 BDT) to eliminate floating-point drift
    val remainingAmount: Long,
    val dueDateEpochDay: Long,
    val dueTimeText: String,
    val repaymentDateEpochDay: Long,
    val description: String = "",
    val createdAtMillis: Long,
    val updatedAtMillis: Long,
    val isCancelled: Boolean = false,
    val cancelledAtMillis: Long = 0L,
    val lastNotifiedEpochDay: Long = 0L
)

@Entity(
    tableName = "ledger_transactions",
    indices = [
        Index("customerId"),
        Index("dueId"),
        Index("type"),
        Index("txDateEpochDay"),
        Index(value = ["requestToken"], unique = true),
        Index(value = ["transactionCode"], unique = true),
        Index("isCancelled")
    ]
)
data class LedgerTransactionEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val transactionCode: String,
    val receiptNumber: String = "",
    val customerId: String = "",
    val dueId: String = "",
    val type: String,
    val amount: Long, // stored in paisa
    val category: String = "",
    val balanceBefore: Long = 0L,
    val balanceAfter: Long = 0L,
    val txDateEpochDay: Long,
    val txTimeText: String,
    val repaymentDateEpochDay: Long = 0L,
    val description: String = "",
    val requestToken: String,
    val createdAtMillis: Long,
    val updatedAtMillis: Long,
    val isCancelled: Boolean = false,
    val cancelledAtMillis: Long = 0L
)

@Entity(
    tableName = "payment_allocations",
    foreignKeys = [
        ForeignKey(
            entity = LedgerTransactionEntity::class,
            parentColumns = ["id"],
            childColumns = ["paymentTransactionId"],
            onDelete = ForeignKey.CASCADE
        ),
        ForeignKey(
            entity = DueEntryEntity::class,
            parentColumns = ["id"],
            childColumns = ["dueEntryId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index("paymentTransactionId"), Index("dueEntryId")]
)
data class PaymentAllocationEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val paymentTransactionId: String,
    val dueEntryId: String,
    val allocatedAmount: Long
)

@Entity(tableName = "audit_history", indices = [Index("actionType"), Index("createdAtMillis")])
data class AuditHistoryEntity(
    @PrimaryKey val id: String,
    val ownerId: String,
    val actionType: String,
    val entityType: String,
    val entityId: String,
    val summary: String,
    val createdAtMillis: Long
)
