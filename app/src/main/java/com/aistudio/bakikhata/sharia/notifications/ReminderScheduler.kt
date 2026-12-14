package com.aistudio.bakikhata.sharia.notifications

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.aistudio.bakikhata.sharia.R
import com.aistudio.bakikhata.sharia.data.local.AppDatabase
import com.aistudio.bakikhata.sharia.util.DhakaDateTime
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

object ReminderScheduler {
    const val CHANNEL_ID = "baki_khata_reminders"
    const val ACTION_DAILY_SWEEP = "com.aistudio.bakikhata.sharia.ACTION_DAILY_SWEEP"
    const val DAILY_SWEEP_REQUEST_CODE = 4041

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "বাকির খাতা রিমাইন্ডার",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "বকেয়া আদায়ের দৈনিক রিমাইন্ডার নোটিফিকেশন"
            }
            val nm = context.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    fun scheduleDailySweep(context: Context, hour: Int = 9, minute: Int = 0) {
        ensureChannel(context)
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderAlarmReceiver::class.java).apply {
            action = ACTION_DAILY_SWEEP
        }
        val pi = PendingIntent.getBroadcast(
            context,
            DAILY_SWEEP_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val nowDhaka = ZonedDateTime.now(DhakaDateTime.ZONE_ID)
        var target = ZonedDateTime.of(LocalDate.now(DhakaDateTime.ZONE_ID), LocalTime.of(hour, minute), DhakaDateTime.ZONE_ID)
        if (!target.isAfter(nowDhaka)) {
            target = target.plusDays(1)
        }

        alarmManager.setInexactRepeating(
            AlarmManager.RTC_WAKEUP,
            target.toInstant().toEpochMilli(),
            AlarmManager.INTERVAL_DAY,
            pi
        )
    }
}

class ReminderAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                ReminderScheduler.ensureChannel(context)
                val db = AppDatabase.getInstance(context)
                val today = DhakaDateTime.todayEpochDay()
                val dues = db.dueEntryDao().getUnpaidRemindersSync().filter {
                    it.repaymentDateEpochDay <= today && it.lastNotifiedEpochDay < today
                }
                if (dues.isNotEmpty()) {
                    val nm = context.getSystemService(NotificationManager::class.java)
                    val notification = NotificationCompat.Builder(context, ReminderScheduler.CHANNEL_ID)
                        .setSmallIcon(R.drawable.baki_khata_logo)
                        .setContentTitle("বাকির খাতা রিমাইন্ডার")
                        .setContentText("আজ ${DhakaDateTime.enToBnDigits(dues.size.toString())} জন কাস্টমারের বকেয়া পরিশোধের সময় হয়েছে।")
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setAutoCancel(true)
                        .build()
                    nm.notify(today.toInt(), notification)

                    db.dueEntryDao().upsertAll(dues.map { it.copy(lastNotifiedEpochDay = today) })
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            ReminderScheduler.scheduleDailySweep(context)
        }
    }
}
