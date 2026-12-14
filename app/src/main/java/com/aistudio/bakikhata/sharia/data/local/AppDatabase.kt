package com.aistudio.bakikhata.sharia.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Dao
interface LocalAccountDao {
    @Query("SELECT * FROM local_accounts WHERE phone = :phone LIMIT 1")
    suspend fun getByPhone(phone: String): LocalAccountEntity?

    @Query("SELECT * FROM local_accounts WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): LocalAccountEntity?

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insert(account: LocalAccountEntity)

    @Update
    suspend fun update(account: LocalAccountEntity)
}

@Dao
interface CustomerDao {
    @Query("SELECT * FROM customers WHERE isDeleted = 0 ORDER BY name ASC")
    fun observeActive(): Flow<List<CustomerEntity>>

    @Query("SELECT * FROM customers WHERE isDeleted = 1 ORDER BY deletedAtMillis DESC")
    fun observeTrashed(): Flow<List<CustomerEntity>>

    @Query("SELECT * FROM customers")
    suspend fun getAllSync(): List<CustomerEntity>

    @Query("SELECT * FROM customers WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): CustomerEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<CustomerEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: CustomerEntity)

    @Query("DELETE FROM customers WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Dao
interface DueEntryDao {
    @Query("SELECT * FROM due_entries WHERE isCancelled = 0 ORDER BY repaymentDateEpochDay ASC, createdAtMillis ASC")
    fun observeActive(): Flow<List<DueEntryEntity>>

    @Query("SELECT * FROM due_entries WHERE customerId = :customerId AND isCancelled = 0 ORDER BY repaymentDateEpochDay ASC, createdAtMillis ASC")
    suspend fun getActiveForCustomerSync(customerId: String): List<DueEntryEntity>

    @Query("SELECT * FROM due_entries WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): DueEntryEntity?

    @Query("SELECT * FROM due_entries WHERE isCancelled = 0 AND remainingAmount > 0")
    suspend fun getUnpaidRemindersSync(): List<DueEntryEntity>

    @Query("SELECT * FROM due_entries")
    suspend fun getAllSync(): List<DueEntryEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: DueEntryEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<DueEntryEntity>)
}

@Dao
interface LedgerTransactionDao {
    @Query("SELECT * FROM ledger_transactions WHERE isCancelled = 0 ORDER BY txDateEpochDay DESC, createdAtMillis DESC")
    fun observeActive(): Flow<List<LedgerTransactionEntity>>

    @Query("SELECT * FROM ledger_transactions WHERE isCancelled = 1 ORDER BY cancelledAtMillis DESC")
    fun observeCancelled(): Flow<List<LedgerTransactionEntity>>

    @Query("SELECT * FROM ledger_transactions WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): LedgerTransactionEntity?

    @Query("SELECT * FROM ledger_transactions WHERE requestToken = :token LIMIT 1")
    suspend fun findByRequestToken(token: String): LedgerTransactionEntity?

    @Query("SELECT * FROM ledger_transactions")
    suspend fun getAllSync(): List<LedgerTransactionEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: LedgerTransactionEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<LedgerTransactionEntity>)

    @Query("DELETE FROM ledger_transactions WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Dao
interface PaymentAllocationDao {
    @Query("SELECT * FROM payment_allocations")
    suspend fun getAllSync(): List<PaymentAllocationEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<PaymentAllocationEntity>)

    @Query("DELETE FROM payment_allocations")
    suspend fun clearAll()
}

@Dao
interface AuditHistoryDao {
    @Query("SELECT * FROM audit_history ORDER BY createdAtMillis DESC LIMIT 200")
    fun observeAll(): Flow<List<AuditHistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(item: AuditHistoryEntity)
}

@Database(
    entities = [
        LocalAccountEntity::class,
        CustomerEntity::class,
        DueEntryEntity::class,
        LedgerTransactionEntity::class,
        PaymentAllocationEntity::class,
        AuditHistoryEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun accountDao(): LocalAccountDao
    abstract fun customerDao(): CustomerDao
    abstract fun dueEntryDao(): DueEntryDao
    abstract fun transactionDao(): LedgerTransactionDao
    abstract fun allocationDao(): PaymentAllocationDao
    abstract fun auditHistoryDao(): AuditHistoryDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        private val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE local_accounts ADD COLUMN recoveryCodesCsv TEXT NOT NULL DEFAULT ''")
            }
        }

        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "baki_khata_ledger.db"
                ).addMigrations(MIGRATION_1_2).build().also { INSTANCE = it }
            }
        }
    }
}
