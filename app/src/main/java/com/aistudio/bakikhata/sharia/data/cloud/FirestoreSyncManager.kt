package com.aistudio.bakikhata.sharia.data.cloud

import androidx.room.withTransaction
import com.aistudio.bakikhata.sharia.data.local.*
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.PersistentCacheSettings
import kotlinx.coroutines.tasks.await

/**
 * Cloud Firestore synchronization manager configured with offline persistence
 * and Last-Write-Wins (updatedAtMillis) conflict resolution on the Free Spark Plan.
 */
class FirestoreSyncManager(
    private val databaseId: String = "ai-studio-702be46b-d114-4b47-8ecf-4198d51944bb"
) {
    val auth: FirebaseAuth by lazy { FirebaseAuth.getInstance() }
    val firestore: FirebaseFirestore by lazy {
        val instance = FirebaseFirestore.getInstance(FirebaseApp.getInstance(), databaseId)
        val settings = FirebaseFirestoreSettings.Builder()
            .setLocalCacheSettings(PersistentCacheSettings.newBuilder().build())
            .build()
        instance.firestoreSettings = settings
        instance
    }

    suspend fun pushFullSnapshot(
        uid: String,
        account: LocalAccountEntity,
        customers: List<CustomerEntity>,
        dues: List<DueEntryEntity>,
        transactions: List<LedgerTransactionEntity>,
        allocations: List<PaymentAllocationEntity>
    ) {
        val userRef = firestore.collection("users").document(uid)
        userRef.set(
            mapOf(
                "uid" to uid,
                "name" to account.name,
                "phone" to account.phone,
                "businessName" to account.businessName,
                "shopPhotoUrl" to account.shopPhotoUri,
                "openingCash" to 0L,
                "themeMode" to "LIGHT",
                "language" to "bn",
                "notificationsEnabled" to true,
                "reminderHour" to 9,
                "reminderMinute" to 0,
                "appLockEnabled" to false,
                "shortcutOrder" to listOf("ADD_DUE", "RECEIVE_PAYMENT", "DAILY_INCOME_EXPENSE"),
                "expenseCategories" to listOf("মালামাল কেনা", "পরিবহন", "দোকান ভাড়া", "বিদ্যুৎ বিল"),
                "lastBackupMillis" to 0L,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()

        val batch = firestore.batch()
        customers.forEach { c ->
            batch.set(
                userRef.collection("customers").document(c.id),
                mapOf(
                    "id" to c.id,
                    "ownerId" to uid,
                    "name" to c.name,
                    "nameNormalized" to c.nameNormalized,
                    "phone" to c.phone,
                    "whatsappPhone" to c.whatsappPhone,
                    "photoUrl" to c.photoUri,
                    "address" to c.address,
                    "note" to c.note,
                    "isDeleted" to c.isDeleted,
                    "deletedAtMillis" to c.deletedAtMillis,
                    "createdAtMillis" to c.createdAtMillis,
                    "updatedAtMillis" to c.updatedAtMillis,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }
        dues.forEach { d ->
            batch.set(
                userRef.collection("due_entries").document(d.id),
                mapOf(
                    "id" to d.id,
                    "ownerId" to uid,
                    "customerId" to d.customerId,
                    "originalAmount" to d.originalAmount,
                    "remainingAmount" to d.remainingAmount,
                    "dueDateEpochDay" to d.dueDateEpochDay,
                    "dueTimeText" to d.dueTimeText,
                    "repaymentDateEpochDay" to d.repaymentDateEpochDay,
                    "description" to d.description,
                    "isCancelled" to d.isCancelled,
                    "cancelledAtMillis" to d.cancelledAtMillis,
                    "lastNotifiedEpochDay" to d.lastNotifiedEpochDay,
                    "createdAtMillis" to d.createdAtMillis,
                    "updatedAtMillis" to d.updatedAtMillis,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }
        transactions.forEach { t ->
            batch.set(
                userRef.collection("ledger_transactions").document(t.id),
                mapOf(
                    "id" to t.id,
                    "ownerId" to uid,
                    "transactionCode" to t.transactionCode,
                    "receiptNumber" to t.receiptNumber,
                    "customerId" to t.customerId,
                    "dueId" to t.dueId,
                    "type" to t.type,
                    "amount" to t.amount,
                    "category" to t.category,
                    "balanceBefore" to t.balanceBefore,
                    "balanceAfter" to t.balanceAfter,
                    "txDateEpochDay" to t.txDateEpochDay,
                    "txTimeText" to t.txTimeText,
                    "repaymentDateEpochDay" to t.repaymentDateEpochDay,
                    "description" to t.description,
                    "requestToken" to t.requestToken,
                    "isCancelled" to t.isCancelled,
                    "cancelledAtMillis" to t.cancelledAtMillis,
                    "createdAtMillis" to t.createdAtMillis,
                    "updatedAtMillis" to t.updatedAtMillis,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }
        allocations.forEach { a ->
            batch.set(
                userRef.collection("payment_allocations").document(a.id),
                mapOf(
                    "id" to a.id,
                    "ownerId" to uid,
                    "paymentTransactionId" to a.paymentTransactionId,
                    "dueEntryId" to a.dueEntryId,
                    "allocatedAmount" to a.allocatedAmount,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }
        batch.commit().await()
    }

    /**
     * Pulls full account ledger from Cloud Firestore and merges into Room DB using
     * Last-Write-Wins (updatedAtMillis) so uninstalling or switching phones restores
     * all customers, dues, transactions, and allocations without overwriting newer offline edits.
     */
    suspend fun pullAndMergeSnapshot(uid: String, db: AppDatabase): Int {
        val userRef = firestore.collection("users").document(uid)

        val remoteCustomers = userRef.collection("customers")
            .whereEqualTo("ownerId", uid)
            .get().await().documents.mapNotNull { doc ->
                val id = doc.getString("id") ?: doc.id
                val name = doc.getString("name") ?: return@mapNotNull null
                CustomerEntity(
                    id = id,
                    ownerId = uid,
                    name = name,
                    nameNormalized = doc.getString("nameNormalized") ?: name.lowercase(),
                    phone = doc.getString("phone") ?: "",
                    whatsappPhone = doc.getString("whatsappPhone") ?: "",
                    photoUri = doc.getString("photoUrl") ?: "",
                    address = doc.getString("address") ?: "",
                    note = doc.getString("note") ?: "",
                    createdAtMillis = (doc.get("createdAtMillis") as? Number)?.toLong() ?: System.currentTimeMillis(),
                    updatedAtMillis = (doc.get("updatedAtMillis") as? Number)?.toLong() ?: 0L,
                    isDeleted = doc.getBoolean("isDeleted") ?: false,
                    deletedAtMillis = (doc.get("deletedAtMillis") as? Number)?.toLong() ?: 0L
                )
            }

        val remoteDues = userRef.collection("due_entries")
            .whereEqualTo("ownerId", uid)
            .get().await().documents.mapNotNull { doc ->
                val id = doc.getString("id") ?: doc.id
                val customerId = doc.getString("customerId") ?: return@mapNotNull null
                DueEntryEntity(
                    id = id,
                    ownerId = uid,
                    customerId = customerId,
                    originalAmount = (doc.get("originalAmount") as? Number)?.toLong() ?: 0L,
                    remainingAmount = (doc.get("remainingAmount") as? Number)?.toLong() ?: 0L,
                    dueDateEpochDay = (doc.get("dueDateEpochDay") as? Number)?.toLong() ?: 0L,
                    dueTimeText = doc.getString("dueTimeText") ?: "00:00",
                    repaymentDateEpochDay = (doc.get("repaymentDateEpochDay") as? Number)?.toLong() ?: 0L,
                    description = doc.getString("description") ?: "",
                    createdAtMillis = (doc.get("createdAtMillis") as? Number)?.toLong() ?: System.currentTimeMillis(),
                    updatedAtMillis = (doc.get("updatedAtMillis") as? Number)?.toLong() ?: 0L,
                    isCancelled = doc.getBoolean("isCancelled") ?: false,
                    cancelledAtMillis = (doc.get("cancelledAtMillis") as? Number)?.toLong() ?: 0L,
                    lastNotifiedEpochDay = (doc.get("lastNotifiedEpochDay") as? Number)?.toLong() ?: 0L
                )
            }

        val remoteTxs = userRef.collection("ledger_transactions")
            .whereEqualTo("ownerId", uid)
            .get().await().documents.mapNotNull { doc ->
                val id = doc.getString("id") ?: doc.id
                val txCode = doc.getString("transactionCode") ?: return@mapNotNull null
                LedgerTransactionEntity(
                    id = id,
                    ownerId = uid,
                    transactionCode = txCode,
                    receiptNumber = doc.getString("receiptNumber") ?: "",
                    customerId = doc.getString("customerId") ?: "",
                    dueId = doc.getString("dueId") ?: "",
                    type = doc.getString("type") ?: TransactionType.DUE_ADD.name,
                    amount = (doc.get("amount") as? Number)?.toLong() ?: 0L,
                    category = doc.getString("category") ?: "",
                    balanceBefore = (doc.get("balanceBefore") as? Number)?.toLong() ?: 0L,
                    balanceAfter = (doc.get("balanceAfter") as? Number)?.toLong() ?: 0L,
                    txDateEpochDay = (doc.get("txDateEpochDay") as? Number)?.toLong() ?: 0L,
                    txTimeText = doc.getString("txTimeText") ?: "00:00",
                    repaymentDateEpochDay = (doc.get("repaymentDateEpochDay") as? Number)?.toLong() ?: 0L,
                    description = doc.getString("description") ?: "",
                    requestToken = doc.getString("requestToken") ?: id,
                    createdAtMillis = (doc.get("createdAtMillis") as? Number)?.toLong() ?: System.currentTimeMillis(),
                    updatedAtMillis = (doc.get("updatedAtMillis") as? Number)?.toLong() ?: 0L,
                    isCancelled = doc.getBoolean("isCancelled") ?: false,
                    cancelledAtMillis = (doc.get("cancelledAtMillis") as? Number)?.toLong() ?: 0L
                )
            }

        val remoteAllocs = userRef.collection("payment_allocations")
            .whereEqualTo("ownerId", uid)
            .get().await().documents.mapNotNull { doc ->
                val id = doc.getString("id") ?: doc.id
                val paymentTxId = doc.getString("paymentTransactionId") ?: return@mapNotNull null
                val dueEntryId = doc.getString("dueEntryId") ?: return@mapNotNull null
                PaymentAllocationEntity(
                    id = id,
                    ownerId = uid,
                    paymentTransactionId = paymentTxId,
                    dueEntryId = dueEntryId,
                    allocatedAmount = (doc.get("allocatedAmount") as? Number)?.toLong() ?: 0L
                )
            }

        var mergedCount = 0
        db.withTransaction {
            val localCustomersById = db.customerDao().getAllSync().associateBy { it.id }
            val customersToUpsert = remoteCustomers.filter { rc ->
                val local = localCustomersById[rc.id]
                local == null || rc.updatedAtMillis >= local.updatedAtMillis
            }
            if (customersToUpsert.isNotEmpty()) {
                db.customerDao().upsertAll(customersToUpsert)
                mergedCount += customersToUpsert.size
            }

            val localDuesById = db.dueEntryDao().getAllSync().associateBy { it.id }
            val duesToUpsert = remoteDues.filter { rd ->
                val local = localDuesById[rd.id]
                local == null || rd.updatedAtMillis >= local.updatedAtMillis
            }
            if (duesToUpsert.isNotEmpty()) {
                db.dueEntryDao().upsertAll(duesToUpsert)
                mergedCount += duesToUpsert.size
            }

            val localTxsById = db.transactionDao().getAllSync().associateBy { it.id }
            val txsToUpsert = remoteTxs.filter { rt ->
                val local = localTxsById[rt.id]
                local == null || rt.updatedAtMillis >= local.updatedAtMillis
            }
            if (txsToUpsert.isNotEmpty()) {
                db.transactionDao().upsertAll(txsToUpsert)
                mergedCount += txsToUpsert.size
            }

            if (remoteAllocs.isNotEmpty()) {
                db.allocationDao().upsertAll(remoteAllocs)
            }
        }
        return mergedCount
    }
}
