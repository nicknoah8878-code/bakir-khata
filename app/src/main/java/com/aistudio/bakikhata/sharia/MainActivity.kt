package com.aistudio.bakikhata.sharia

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.aistudio.bakikhata.sharia.data.local.*
import com.aistudio.bakikhata.sharia.data.repository.LedgerRepository
import com.aistudio.bakikhata.sharia.export.PdfGenerator
import com.aistudio.bakikhata.sharia.notifications.ReminderScheduler
import com.aistudio.bakikhata.sharia.ui.components.*
import com.aistudio.bakikhata.sharia.ui.theme.BakiKhataTheme
import com.aistudio.bakikhata.sharia.util.DhakaDateTime
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ReminderScheduler.scheduleDailySweep(this)
        val db = AppDatabase.getInstance(this)
        val repo = LedgerRepository(db)
        val prefs = getSharedPreferences("baki_khata_prefs", Context.MODE_PRIVATE)

        setContent {
            var isDark by remember { mutableStateOf(prefs.getBoolean("is_dark", false)) }
            var currentAccount by remember { mutableStateOf<LocalAccountEntity?>(null) }
            var justRegisteredCodes by remember { mutableStateOf<List<String>?>(null) }
            var sessionBooted by remember { mutableStateOf(false) }

            val context = LocalContext.current
            val notifLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.RequestPermission()
            ) { }

            LaunchedEffect(Unit) {
                val savedPhone = prefs.getString("logged_phone", null)
                if (!savedPhone.isNullOrBlank()) {
                    currentAccount = repo.restoreSessionByPhone(savedPhone)
                }
                sessionBooted = true
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED
                    ) {
                        notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
            }

            BakiKhataTheme(darkTheme = isDark) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    if (!sessionBooted) {
                        Box(
                            modifier = Modifier.fillMaxSize().background(AppPalette.NavyDeep),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(color = Color.White)
                        }
                    } else if (currentAccount == null) {
                        AuthScreen(
                            repo = repo,
                            onAuthenticated = { acct, regCodes ->
                                prefs.edit().putString("logged_phone", acct.phone).apply()
                                currentAccount = acct
                                if (!regCodes.isNullOrEmpty()) justRegisteredCodes = regCodes
                            }
                        )
                    } else {
                        MainDashboardShell(
                            account = currentAccount!!,
                            repo = repo,
                            db = db,
                            isDark = isDark,
                            onAccountUpdated = { currentAccount = it },
                            onToggleTheme = {
                                isDark = !isDark
                                prefs.edit().putBoolean("is_dark", isDark).apply()
                            },
                            onLogout = {
                                prefs.edit().remove("logged_phone").apply()
                                currentAccount = null
                            }
                        )

                        justRegisteredCodes?.let { codes ->
                            RegistrationRecoveryCodesDialog(
                                codes = codes,
                                onCopyAll = {
                                    val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    cb.setPrimaryClip(ClipData.newPlainText("Recovery Codes", codes.joinToString("\n")))
                                    Toast.makeText(context, "সব রিকভারি কোড কপি হয়েছে", Toast.LENGTH_SHORT).show()
                                },
                                onDismiss = { justRegisteredCodes = null }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AuthScreen(
    repo: LedgerRepository,
    onAuthenticated: (LocalAccountEntity, List<String>?) -> Unit
) {
    val scope = rememberCoroutineScope()
    var mode by remember { mutableStateOf("login") }
    var name by remember { mutableStateOf("") }
    var businessName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var pin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var recoveryCode by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf("") }
    var infoMsg by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Brush.linearGradient(listOf(AppPalette.NavyDeep, AppPalette.NavyMid, AppPalette.NavyBright)))
                .padding(horizontal = 24.dp, vertical = 28.dp)
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                Image(
                    painter = painterResource(id = R.drawable.baki_khata_logo),
                    contentDescription = "বাকির খাতা",
                    modifier = Modifier.size(64.dp).clip(RoundedCornerShape(16.dp))
                )
                Spacer(Modifier.height(10.dp))
                Text("বাকির খাতা (Baki Khata)", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = Color.White)
                Text("তৈরি করেছেন: শাহারিয়া", style = MaterialTheme.typography.bodyMedium, color = Color(0xFFC7E0FA))
            }
        }

        Column(modifier = Modifier.fillMaxWidth().padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = mode == "login", onClick = { mode = "login"; errorMsg = ""; infoMsg = "" }, label = { Text("লগইন") })
                FilterChip(selected = mode == "register", onClick = { mode = "register"; errorMsg = ""; infoMsg = "" }, label = { Text("নতুন অ্যাকাউন্ট") })
                FilterChip(selected = mode == "recover", onClick = { mode = "recover"; errorMsg = ""; infoMsg = "" }, label = { Text("পিন ভুলে গেছেন?") })
            }
            Spacer(Modifier.height(12.dp))

            if (errorMsg.isNotEmpty()) {
                Surface(shape = RoundedCornerShape(12.dp), color = AppPalette.RoseSoft, modifier = Modifier.fillMaxWidth()) {
                    Text(errorMsg, color = AppPalette.RoseStrong, fontSize = 12.sp, modifier = Modifier.padding(12.dp))
                }
                Spacer(Modifier.height(8.dp))
            }
            if (infoMsg.isNotEmpty()) {
                Surface(shape = RoundedCornerShape(12.dp), color = AppPalette.EmeraldSoft, modifier = Modifier.fillMaxWidth()) {
                    Text(infoMsg, color = AppPalette.EmeraldStrong, fontSize = 12.sp, modifier = Modifier.padding(12.dp))
                }
                Spacer(Modifier.height(8.dp))
            }

            if (mode == "register") {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("আপনার নাম *") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = businessName, onValueChange = { businessName = it }, label = { Text("দোকানের নাম") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
            }

            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it },
                label = { Text("মোবাইল নম্বর (01XXXXXXXXX) *") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(8.dp))

            if (mode == "recover") {
                OutlinedTextField(value = recoveryCode, onValueChange = { recoveryCode = it }, label = { Text("রিকভারি কোড (BK-XXXX-XXXX) *") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
            }

            OutlinedTextField(
                value = pin,
                onValueChange = { pin = it },
                label = { Text(if (mode == "recover") "নতুন ৪ ডিজিটের পিন *" else "৪ ডিজিটের পিন *") },
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                modifier = Modifier.fillMaxWidth()
            )

            if (mode == "register" || mode == "recover") {
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = confirmPin,
                    onValueChange = { confirmPin = it },
                    label = { Text("পিন নিশ্চিত করুন *") },
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Spacer(Modifier.height(16.dp))
            Button(
                onClick = {
                    scope.launch {
                        errorMsg = ""
                        when (mode) {
                            "register" -> repo.registerAccount(name, businessName, phone, pin, confirmPin)
                                .onSuccess { (acct, codes) -> onAuthenticated(acct, codes) }
                                .onFailure { errorMsg = it.message ?: "ত্রুটি হয়েছে" }
                            "recover" -> repo.recoverPinWithCode(phone, recoveryCode, pin, confirmPin)
                                .onSuccess {
                                    mode = "login"
                                    pin = ""
                                    confirmPin = ""
                                    infoMsg = "নতুন পিন সেট হয়েছে! এখন লগইন করুন।"
                                }
                                .onFailure { errorMsg = it.message ?: "ত্রুটি হয়েছে" }
                            else -> repo.login(phone, pin)
                                .onSuccess { acct -> onAuthenticated(acct, null) }
                                .onFailure { errorMsg = it.message ?: "ত্রুটি হয়েছে" }
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
            ) {
                Text(
                    when (mode) {
                        "register" -> "অ্যাকাউন্ট তৈরি করুন"
                        "recover" -> "নতুন পিন সেট করুন"
                        else -> "লগইন করুন"
                    },
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

private data class ShortcutDef(
    val id: String,
    val label: String,
    val icon: ImageVector,
    val bg: Color,
    val tint: Color
)

@Composable
private fun MainDashboardShell(
    account: LocalAccountEntity,
    repo: LedgerRepository,
    db: AppDatabase,
    isDark: Boolean,
    onAccountUpdated: (LocalAccountEntity) -> Unit,
    onToggleTheme: () -> Unit,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("baki_khata_prefs", Context.MODE_PRIVATE) }
    val today = remember { DhakaDateTime.todayEpochDay() }

    var selectedTab by remember { mutableIntStateOf(0) }
    var selectedCustomerId by remember { mutableStateOf<String?>(null) }
    var showAddCustomer by remember { mutableStateOf(false) }
    var editingCustomer by remember { mutableStateOf<CustomerEntity?>(null) }
    var txModalMode by remember { mutableStateOf<Pair<Boolean, String?>?>(null) }
    var cashModalType by remember { mutableStateOf<TransactionType?>(null) }
    var showCalculator by remember { mutableStateOf(false) }
    var showShortcutPicker by remember { mutableStateOf(false) }
    var rescheduleCustomer by remember { mutableStateOf<Triple<String, String, Long>?>(null) }

    val allShortcuts = remember {
        listOf(
            ShortcutDef("NEW_CUST", "নতুন কাস্টমার", Icons.Default.PersonAdd, Color(0xFFE0F2FE), Color(0xFF0369A1)),
            ShortcutDef("ADD_DUE", "বাকি যোগ", Icons.Default.AddCircleOutline, AppPalette.RoseSoft, AppPalette.RoseStrong),
            ShortcutDef("PAY", "টাকা গ্রহণ", Icons.Default.Payments, AppPalette.EmeraldSoft, AppPalette.EmeraldStrong),
            ShortcutDef("CUST_LIST", "কাস্টমার", Icons.Default.People, Color(0xFFF3E8FF), Color(0xFF7E22CE)),
            ShortcutDef("CASHBOOK", "দৈনিক আয়-ব্যয়", Icons.Default.AccountBalanceWallet, Color(0xFFECFEFF), Color(0xFF0E7490)),
            ShortcutDef("REMINDERS", "রিমাইন্ডার", Icons.Default.Notifications, AppPalette.AmberSoft, Color(0xFFB45309)),
            ShortcutDef("CALC", "ক্যালকুলেটর", Icons.Default.Calculate, Color(0xFFEEF2FF), Color(0xFF4338CA)),
            ShortcutDef("SETTINGS", "রিকভারি কোড", Icons.Default.Lock, Color(0xFFF1F5F9), Color(0xFF334155))
        )
    }

    var activeShortcutIds by remember {
        mutableStateOf(
            prefs.getString("shortcuts_${account.phone}", "NEW_CUST,ADD_DUE,PAY,CUST_LIST,CASHBOOK,REMINDERS,CALC,SETTINGS")
                ?.split(",")?.filter { it.isNotBlank() } ?: listOf("NEW_CUST", "ADD_DUE", "PAY", "CUST_LIST", "CASHBOOK", "REMINDERS")
        )
    }

    val customers by db.customerDao().observeActive().collectAsState(initial = emptyList())
    val trashedCustomers by db.customerDao().observeTrashed().collectAsState(initial = emptyList())
    val dueEntries by db.dueEntryDao().observeActive().collectAsState(initial = emptyList())
    val activeTransactions by db.transactionDao().observeActive().collectAsState(initial = emptyList())
    val cancelledTransactions by db.transactionDao().observeCancelled().collectAsState(initial = emptyList())

    val balancesByCustomer = remember(dueEntries) {
        dueEntries.groupBy { it.customerId }.mapValues { (_, list) -> list.sumOf { it.remainingAmount } }
    }
    val nextDateByCustomer = remember(dueEntries) {
        dueEntries.filter { it.remainingAmount > 0L }
            .groupBy { it.customerId }
            .mapValues { (_, list) -> list.minOfOrNull { it.repaymentDateEpochDay } }
    }
    val overdueCustomerIds = remember(dueEntries, today) {
        dueEntries.filter { it.remainingAmount > 0L && it.repaymentDateEpochDay < today }.map { it.customerId }.toSet()
    }

    val unpaidDueEntries = remember(dueEntries) { dueEntries.filter { it.remainingAmount > 0L } }
    val reminderCount = remember(unpaidDueEntries, today) {
        unpaidDueEntries.count { it.repaymentDateEpochDay <= today }
    }

    val totalReceivable = balancesByCustomer.values.sum()
    val todayCollected = activeTransactions.filter { it.txDateEpochDay == today && it.type == TransactionType.PAYMENT_RECEIVE.name }.sumOf { it.amount }
    val todayCashIn = activeTransactions.filter { it.txDateEpochDay == today && it.type == TransactionType.CASH_IN.name }.sumOf { it.amount }
    val todayExpense = activeTransactions.filter { it.txDateEpochDay == today && (it.type == TransactionType.EXPENSE.name || it.type == TransactionType.CASH_OUT.name) }.sumOf { it.amount }
    val totalCashIn = activeTransactions.filter { it.type == TransactionType.CASH_IN.name || it.type == TransactionType.PAYMENT_RECEIVE.name }.sumOf { it.amount }
    val totalCashOut = activeTransactions.filter { it.type == TransactionType.EXPENSE.name || it.type == TransactionType.CASH_OUT.name }.sumOf { it.amount }
    val cashInHand = totalCashIn - totalCashOut

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(selected = selectedTab == 0, onClick = { selectedTab = 0; selectedCustomerId = null }, icon = { Icon(Icons.Default.Home, null) }, label = { Text("হোম", fontSize = 11.sp) })
                NavigationBarItem(selected = selectedTab == 1, onClick = { selectedTab = 1; selectedCustomerId = null }, icon = { Icon(Icons.Default.People, null) }, label = { Text("কাস্টমার", fontSize = 11.sp) })
                NavigationBarItem(selected = selectedTab == 2, onClick = { selectedTab = 2; selectedCustomerId = null }, icon = { Icon(Icons.Default.AccountBalanceWallet, null) }, label = { Text("আয়-ব্যয়", fontSize = 11.sp) })
                NavigationBarItem(selected = selectedTab == 3, onClick = { selectedTab = 3; selectedCustomerId = null }, icon = { Icon(Icons.Default.Notifications, null) }, label = { Text("রিমাইন্ডার", fontSize = 11.sp) })
                NavigationBarItem(selected = selectedTab == 4, onClick = { selectedTab = 4; selectedCustomerId = null }, icon = { Icon(Icons.Default.Settings, null) }, label = { Text("সেটিংস", fontSize = 11.sp) })
            }
        }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Brush.linearGradient(listOf(AppPalette.NavyDeep, AppPalette.NavyMid, AppPalette.NavyBright)))
                    .padding(horizontal = 16.dp, vertical = 14.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Image(
                                painter = painterResource(id = R.drawable.baki_khata_logo),
                                contentDescription = null,
                                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(10.dp))
                            )
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(account.businessName, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("বাকির খাতা · ${account.name}", color = Color(0xFFC7E0FA), fontSize = 11.sp)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            IconButton(onClick = { showCalculator = true }) {
                                Icon(Icons.Default.Calculate, contentDescription = "ক্যালকুলেটর", tint = Color.White)
                            }
                            BadgedBox(
                                badge = {
                                    if (reminderCount > 0) {
                                        Badge { Text(DhakaDateTime.enToBnDigits(reminderCount.toString())) }
                                    }
                                }
                            ) {
                                IconButton(onClick = { selectedTab = 3; selectedCustomerId = null }) {
                                    Icon(Icons.Default.Notifications, contentDescription = "রিমাইন্ডার", tint = Color.White)
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = Color.White.copy(alpha = 0.14f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(DhakaDateTime.formatReadableBn(today), color = Color.White, fontSize = 12.sp)
                            Text(DhakaDateTime.enToBnDigits(DhakaDateTime.currentTimeText()), color = Color(0xFFE0F2FE), fontSize = 12.sp)
                        }
                    }
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(14.dp)
            ) {
                when {
                    selectedTab == 1 && selectedCustomerId != null -> {
                        val cust = customers.find { it.id == selectedCustomerId }
                        if (cust == null) {
                            selectedCustomerId = null
                        } else {
                            val custBalance = balancesByCustomer[cust.id] ?: 0L
                            val custNextEpoch = nextDateByCustomer[cust.id]
                            val isOverdue = cust.id in overdueCustomerIds
                            val custTxs = activeTransactions.filter { it.customerId == cust.id }
                            val custOpenDues = unpaidDueEntries.filter { it.customerId == cust.id }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TextButton(onClick = { selectedCustomerId = null }) {
                                    Icon(Icons.AutoMirrored.Filled.ArrowBack, null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("ফিরে যান")
                                }
                                Row {
                                    TextButton(onClick = { editingCustomer = cust }) { Text("সম্পাদনা") }
                                    TextButton(onClick = {
                                        scope.launch {
                                            repo.softDeleteCustomer(cust.id)
                                            selectedCustomerId = null
                                        }
                                    }) { Text("মুছুন", color = AppPalette.RoseStrong) }
                                }
                            }

                            Card(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(16.dp)) {
                                    Text(cust.name, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = if (isOverdue) AppPalette.RoseStrong else MaterialTheme.colorScheme.onSurface)
                                    Text(
                                        if (cust.phone.isNotBlank()) DhakaDateTime.enToBnDigits(cust.phone) else "নম্বর নেই",
                                        fontSize = 12.sp,
                                        color = Color(0xFF64748B)
                                    )
                                    if (cust.phone.isNotBlank()) {
                                        Spacer(Modifier.height(10.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            OutlinedButton(onClick = {
                                                context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${cust.phone}")))
                                            }) {
                                                Icon(Icons.Default.Phone, null, modifier = Modifier.size(16.dp))
                                                Spacer(Modifier.width(4.dp))
                                                Text("কল", fontSize = 12.sp)
                                            }
                                            OutlinedButton(onClick = {
                                                val clean = (cust.whatsappPhone.ifBlank { cust.phone }).filter { it.isDigit() }
                                                val wa = if (clean.startsWith("01")) "88$clean" else clean
                                                val msg = Uri.encode("আসসালামু আলাইকুম ${cust.name}, আপনার বর্তমান বকেয়া ${formatTakaBn(custBalance)}।")
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$wa?text=$msg")))
                                            }) {
                                                Text("WhatsApp", fontSize = 12.sp, color = AppPalette.EmeraldStrong)
                                            }
                                        }
                                    }

                                    Spacer(Modifier.height(12.dp))
                                    Surface(
                                        shape = RoundedCornerShape(14.dp),
                                        color = if (custBalance > 0L) AppPalette.RoseSoft else AppPalette.EmeraldSoft,
                                        border = BorderStroke(1.dp, if (custBalance > 0L) AppPalette.RoseBorder else AppPalette.EmeraldBorder),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(modifier = Modifier.padding(14.dp)) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Column {
                                                    Text("বর্তমান বকেয়া", fontSize = 12.sp, color = Color(0xFF475569))
                                                    Text(
                                                        formatTakaBn(custBalance),
                                                        fontSize = 22.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (custBalance > 0L) AppPalette.RoseStrong else AppPalette.EmeraldStrong
                                                    )
                                                }
                                                if (custBalance > 0L) {
                                                    Button(
                                                        onClick = { rescheduleCustomer = Triple(cust.id, cust.name, custBalance) },
                                                        colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid),
                                                        shape = RoundedCornerShape(10.dp)
                                                    ) {
                                                        Icon(Icons.Default.CalendarMonth, null, tint = Color.White, modifier = Modifier.size(16.dp))
                                                        Spacer(Modifier.width(4.dp))
                                                        Text("নতুন তারিখ", color = Color.White, fontSize = 12.sp)
                                                    }
                                                }
                                            }
                                            if (custBalance > 0L && custNextEpoch != null) {
                                                Spacer(Modifier.height(6.dp))
                                                Text(
                                                    "পরবর্তী পরিশোধের তারিখ: ${DhakaDateTime.formatReadableBn(custNextEpoch)}${if (isOverdue) " (মেয়াদোত্তীর্ণ)" else ""}",
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = if (isOverdue) AppPalette.RoseStrong else AppPalette.NavyDeep
                                                )
                                            }
                                        }
                                    }

                                    Spacer(Modifier.height(12.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                                        Button(
                                            onClick = { txModalMode = true to cust.id },
                                            modifier = Modifier.weight(1f),
                                            colors = ButtonDefaults.buttonColors(containerColor = AppPalette.RoseStrong)
                                        ) { Text("বাকি যোগ", color = Color.White) }
                                        Button(
                                            onClick = { txModalMode = false to cust.id },
                                            modifier = Modifier.weight(1f),
                                            colors = ButtonDefaults.buttonColors(containerColor = AppPalette.EmeraldStrong)
                                        ) { Text("টাকা গ্রহণ", color = Color.White) }
                                    }
                                }
                            }

                            if (custOpenDues.isNotEmpty()) {
                                Spacer(Modifier.height(12.dp))
                                Text("বকেয়া পরিশোধের সূচি", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                Spacer(Modifier.height(6.dp))
                                custOpenDues.forEach { d ->
                                    Card(shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
                                        Row(
                                            modifier = Modifier.padding(12.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(DhakaDateTime.formatReadableBn(d.repaymentDateEpochDay), fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                                Text(d.description, fontSize = 11.sp, color = Color(0xFF64748B))
                                            }
                                            Text(formatTakaBn(d.remainingAmount), fontWeight = FontWeight.Bold, color = AppPalette.RoseStrong, fontSize = 13.sp)
                                        }
                                    }
                                }
                            }

                            Spacer(Modifier.height(12.dp))
                            Text("লেনদেনের ইতিহাস (${DhakaDateTime.enToBnDigits(custTxs.size.toString())})", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(Modifier.height(6.dp))
                            custTxs.forEach { tx ->
                                val isPay = tx.type == TransactionType.PAYMENT_RECEIVE.name
                                Card(shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
                                    Row(
                                        modifier = Modifier.padding(12.dp).fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(if (isPay) "টাকা গ্রহণ" else "বাকি দেওয়া", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = if (isPay) AppPalette.EmeraldStrong else AppPalette.RoseStrong)
                                            Text("${DhakaDateTime.formatReadableBn(tx.txDateEpochDay)} · ${tx.description}", fontSize = 11.sp, color = Color(0xFF64748B))
                                            Text("আগে: ${formatTakaBn(tx.balanceBefore)} → পরে: ${formatTakaBn(tx.balanceAfter)}", fontSize = 10.sp, color = Color(0xFF64748B))
                                        }
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(formatTakaBn(tx.amount), fontWeight = FontWeight.Bold, color = if (isPay) AppPalette.EmeraldStrong else AppPalette.RoseStrong)
                                            if (isPay) {
                                                IconButton(onClick = {
                                                    val pdf = PdfGenerator.generatePaymentReceiptPdf(context, account.businessName, account.phone, cust, tx)
                                                    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", pdf)
                                                    val share = Intent(Intent.ACTION_VIEW).apply {
                                                        setDataAndType(uri, "application/pdf")
                                                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                                    }
                                                    runCatching { context.startActivity(share) }.onFailure {
                                                        Toast.makeText(context, "রসিদ তৈরি হয়েছে: ${pdf.name}", Toast.LENGTH_SHORT).show()
                                                    }
                                                }) {
                                                    Icon(Icons.Default.PictureAsPdf, contentDescription = "PDF রসিদ", tint = AppPalette.NavyMid)
                                                }
                                            }
                                            IconButton(onClick = { scope.launch { repo.cancelTransaction(tx.id) } }) {
                                                Icon(Icons.Default.Delete, contentDescription = "বাতিল", tint = AppPalette.RoseStrong)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    selectedTab == 0 -> {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("দ্রুত শর্টকাট", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            TextButton(onClick = { showShortcutPicker = true }) {
                                Icon(Icons.Default.Add, null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("শর্টকাট", fontSize = 12.sp)
                            }
                        }

                        val shownShortcuts = allShortcuts.filter { it.id in activeShortcutIds }
                        shownShortcuts.chunked(4).forEach { rowItems ->
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                rowItems.forEach { s ->
                                    RosePetalShortcutButton(
                                        label = s.label,
                                        icon = s.icon,
                                        petalColor = s.bg,
                                        iconTint = s.tint,
                                        onClick = {
                                            when (s.id) {
                                                "NEW_CUST" -> showAddCustomer = true
                                                "ADD_DUE" -> if (customers.isEmpty()) showAddCustomer = true else txModalMode = true to null
                                                "PAY" -> if (customers.isEmpty()) showAddCustomer = true else txModalMode = false to null
                                                "CUST_LIST" -> selectedTab = 1
                                                "CASHBOOK" -> selectedTab = 2
                                                "REMINDERS" -> selectedTab = 3
                                                "CALC" -> showCalculator = true
                                                "SETTINGS" -> selectedTab = 4
                                            }
                                        },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                repeat(4 - rowItems.size) { Spacer(Modifier.weight(1f)) }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                            KpiBox("মোট কাস্টমার", DhakaDateTime.enToBnDigits(customers.size.toString()), AppPalette.SkySoft, AppPalette.SkyBorder, AppPalette.NavyDeep, Modifier.weight(1f))
                            KpiBox("মোট বাকি (পাবো)", formatTakaBn(totalReceivable), AppPalette.RoseSoft, AppPalette.RoseBorder, AppPalette.RoseStrong, Modifier.weight(1f))
                        }
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                            KpiBox("আজকের টাকা গ্রহণ", formatTakaBn(todayCollected), AppPalette.EmeraldSoft, AppPalette.EmeraldBorder, AppPalette.EmeraldStrong, Modifier.weight(1f))
                            KpiBox("আজকের নগদ আয়", formatTakaBn(todayCashIn), AppPalette.EmeraldSoft, AppPalette.EmeraldBorder, AppPalette.EmeraldStrong, Modifier.weight(1f))
                        }
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                            KpiBox("আজকের খরচ", formatTakaBn(todayExpense), AppPalette.RoseSoft, AppPalette.RoseBorder, AppPalette.RoseStrong, Modifier.weight(1f))
                            KpiBox("হাতে নগদ টাকা", formatTakaBn(cashInHand), AppPalette.SkySoft, AppPalette.SkyBorder, AppPalette.NavyDeep, Modifier.weight(1f))
                        }
                    }

                    selectedTab == 1 -> {
                        var query by remember { mutableStateOf("") }
                        var filter by remember { mutableStateOf("ALL") }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("কাস্টমার তালিকা", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Button(onClick = { showAddCustomer = true }, colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)) {
                                Icon(Icons.Default.PersonAdd, null, tint = Color.White, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("নতুন", color = Color.White, fontSize = 12.sp)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        OutlinedTextField(
                            value = query,
                            onValueChange = { query = it },
                            placeholder = { Text("নাম বা মোবাইল খুঁজুন...") },
                            leadingIcon = { Icon(Icons.Default.Search, null) },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(selected = filter == "ALL", onClick = { filter = "ALL" }, label = { Text("সব") })
                            FilterChip(selected = filter == "DUE", onClick = { filter = "DUE" }, label = { Text("বাকি আছে") })
                            FilterChip(selected = filter == "PAID", onClick = { filter = "PAID" }, label = { Text("পরিশোধিত") })
                        }
                        Spacer(Modifier.height(8.dp))

                        val filtered = customers.filter { c ->
                            val bal = balancesByCustomer[c.id] ?: 0L
                            val matchesQ = query.isBlank() || c.name.contains(query, ignoreCase = true) || c.phone.contains(query)
                            val matchesF = when (filter) {
                                "DUE" -> bal > 0L
                                "PAID" -> bal == 0L
                                else -> true
                            }
                            matchesQ && matchesF
                        }

                        if (filtered.isEmpty()) {
                            Text("কোনো কাস্টমার পাওয়া যায়নি", fontSize = 13.sp, color = Color(0xFF64748B), modifier = Modifier.padding(16.dp))
                        } else {
                            filtered.forEach { c ->
                                val bal = balancesByCustomer[c.id] ?: 0L
                                val overdue = c.id in overdueCustomerIds
                                Card(
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp).clickable { selectedCustomerId = c.id }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(14.dp).fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(c.name, fontWeight = FontWeight.Bold, color = if (overdue) AppPalette.RoseStrong else MaterialTheme.colorScheme.onSurface)
                                            Text(if (c.phone.isNotBlank()) DhakaDateTime.enToBnDigits(c.phone) else "নম্বর নেই", fontSize = 11.sp, color = Color(0xFF64748B))
                                        }
                                        Column(horizontalAlignment = Alignment.End) {
                                            Text(formatTakaBn(bal), fontWeight = FontWeight.Bold, color = if (bal > 0L) AppPalette.RoseStrong else AppPalette.EmeraldStrong)
                                            Text(if (bal > 0L) (if (overdue) "মেয়াদোত্তীর্ণ" else "বাকি") else "পরিশোধিত", fontSize = 10.sp, color = Color(0xFF64748B))
                                        }
                                    }
                                }
                            }
                        }
                    }

                    selectedTab == 2 -> {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { cashModalType = TransactionType.CASH_IN }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = AppPalette.EmeraldStrong)) {
                                Text("+ নগদ আয়", color = Color.White)
                            }
                            Button(onClick = { cashModalType = TransactionType.EXPENSE }, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = AppPalette.RoseStrong)) {
                                Text("+ খরচ", color = Color.White)
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        KpiBox("মোট হাতে নগদ টাকা", formatTakaBn(cashInHand), AppPalette.SkySoft, AppPalette.SkyBorder, AppPalette.NavyDeep, Modifier.fillMaxWidth())
                        Spacer(Modifier.height(10.dp))
                        val cashTxs = activeTransactions.filter {
                            it.type == TransactionType.CASH_IN.name || it.type == TransactionType.EXPENSE.name || it.type == TransactionType.CASH_OUT.name
                        }
                        cashTxs.forEach { tx ->
                            val isIncome = tx.type == TransactionType.CASH_IN.name
                            Card(shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
                                Row(
                                    modifier = Modifier.padding(12.dp).fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("${tx.category} (${if (isIncome) "আয়" else "খরচ"})", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                        Text("${DhakaDateTime.formatReadableBn(tx.txDateEpochDay)} · ${tx.description}", fontSize = 11.sp, color = Color(0xFF64748B))
                                    }
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text(formatTakaBn(tx.amount), fontWeight = FontWeight.Bold, color = if (isIncome) AppPalette.EmeraldStrong else AppPalette.RoseStrong)
                                        IconButton(onClick = { scope.launch { repo.cancelTransaction(tx.id) } }) {
                                            Icon(Icons.Default.Delete, null, tint = AppPalette.RoseStrong, modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }

                    selectedTab == 3 -> {
                        var cat by remember { mutableStateOf("OVERDUE") }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            FilterChip(selected = cat == "OVERDUE", onClick = { cat = "OVERDUE" }, label = { Text("মেয়াদোত্তীর্ণ") })
                            FilterChip(selected = cat == "TODAY", onClick = { cat = "TODAY" }, label = { Text("আজকের") })
                            FilterChip(selected = cat == "UPCOMING", onClick = { cat = "UPCOMING" }, label = { Text("আসন্ন") })
                        }
                        Spacer(Modifier.height(8.dp))
                        val custMap = remember(customers) { customers.associateBy { it.id } }
                        val filteredDues = unpaidDueEntries.filter { d ->
                            when (cat) {
                                "OVERDUE" -> d.repaymentDateEpochDay < today
                                "TODAY" -> d.repaymentDateEpochDay == today
                                else -> d.repaymentDateEpochDay > today
                            }
                        }
                        if (filteredDues.isEmpty()) {
                            Text("এই বিভাগে কোনো রিমাইন্ডার নেই", fontSize = 13.sp, color = Color(0xFF64748B), modifier = Modifier.padding(16.dp))
                        } else {
                            filteredDues.forEach { due ->
                                val cust = custMap[due.customerId]
                                if (cust != null) {
                                    Card(shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                        Row(
                                            modifier = Modifier.padding(14.dp).fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(cust.name, fontWeight = FontWeight.Bold)
                                                Text("তারিখ: ${DhakaDateTime.formatReadableBn(due.repaymentDateEpochDay)}", fontSize = 11.sp, color = Color(0xFF64748B))
                                                Text("বাকি: ${formatTakaBn(due.remainingAmount)}", fontWeight = FontWeight.Bold, color = AppPalette.RoseStrong, fontSize = 12.sp)
                                            }
                                            OutlinedButton(onClick = {
                                                rescheduleCustomer = Triple(cust.id, cust.name, balancesByCustomer[cust.id] ?: due.remainingAmount)
                                            }) {
                                                Icon(Icons.Default.CalendarMonth, null, modifier = Modifier.size(16.dp))
                                                Spacer(Modifier.width(4.dp))
                                                Text("তারিখ", fontSize = 11.sp)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    selectedTab == 4 -> {
                        var shopEdit by remember(account.businessName) { mutableStateOf(account.businessName) }
                        var nameEdit by remember(account.name) { mutableStateOf(account.name) }
                        var copiedFeedback by remember { mutableStateOf(false) }
                        val savedCodes = remember(account.recoveryCodesCsv) {
                            account.recoveryCodesCsv.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                        }

                        Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp)) {
                                Text("প্রোফাইল ও দোকান", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                Spacer(Modifier.height(8.dp))
                                OutlinedTextField(value = nameEdit, onValueChange = { nameEdit = it }, label = { Text("নাম") }, modifier = Modifier.fillMaxWidth())
                                Spacer(Modifier.height(8.dp))
                                OutlinedTextField(value = shopEdit, onValueChange = { shopEdit = it }, label = { Text("দোকানের নাম") }, modifier = Modifier.fillMaxWidth())
                                Spacer(Modifier.height(8.dp))
                                Button(
                                    onClick = {
                                        scope.launch {
                                            val updated = repo.updateProfile(account, nameEdit, shopEdit)
                                            onAccountUpdated(updated)
                                            Toast.makeText(context, "প্রোফাইল সেভ হয়েছে", Toast.LENGTH_SHORT).show()
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
                                ) { Text("তথ্য সংরক্ষণ করুন", color = Color.White) }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = AppPalette.EmeraldSoft)
                        ) {
                            Column(Modifier.padding(16.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        "সংরক্ষিত রিকভারি কোড (${DhakaDateTime.enToBnDigits(savedCodes.size.toString())})",
                                        fontWeight = FontWeight.Bold,
                                        color = AppPalette.EmeraldStrong
                                    )
                                    TextButton(onClick = {
                                        val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                        cb.setPrimaryClip(ClipData.newPlainText("Recovery Codes", savedCodes.joinToString("\n")))
                                        copiedFeedback = true
                                    }) {
                                        Text(if (copiedFeedback) "কপি হয়েছে" else "সব কপি")
                                    }
                                }
                                Text("পিন ভুলে গেলে এই কোডগুলো দিয়ে নতুন পিন সেট করতে পারবেন।", fontSize = 11.sp, color = AppPalette.EmeraldStrong)
                                Spacer(Modifier.height(8.dp))
                                savedCodes.chunked(2).forEach { pair ->
                                    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        pair.forEach { code ->
                                            Surface(modifier = Modifier.weight(1f), shape = RoundedCornerShape(8.dp), color = Color.White) {
                                                Text(
                                                    text = code,
                                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                                                    fontFamily = FontFamily.Monospace,
                                                    fontWeight = FontWeight.Bold,
                                                    fontSize = 12.sp,
                                                    color = Color(0xFF0F172A)
                                                )
                                            }
                                        }
                                    }
                                }
                                Spacer(Modifier.height(8.dp))
                                OutlinedButton(onClick = {
                                    scope.launch {
                                        val refreshed = repo.regenerateRecoveryCodes(account)
                                        onAccountUpdated(refreshed)
                                        copiedFeedback = false
                                    }
                                }) { Text("নতুন রিকভারি কোড তৈরি করুন") }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(16.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("ডার্ক মোড (Dark Mode)")
                                    Switch(checked = isDark, onCheckedChange = { onToggleTheme() })
                                }
                                if (trashedCustomers.isNotEmpty() || cancelledTransactions.isNotEmpty()) {
                                    Spacer(Modifier.height(10.dp))
                                    Text("ট্র্যাশ (${DhakaDateTime.enToBnDigits((trashedCustomers.size + cancelledTransactions.size).toString())})", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                    trashedCustomers.forEach { tc ->
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                            Text(tc.name, fontSize = 12.sp)
                                            TextButton(onClick = { scope.launch { repo.restoreCustomer(tc.id) } }) { Text("পুনরুদ্ধার") }
                                        }
                                    }
                                    cancelledTransactions.forEach { tt ->
                                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                            Text("${tt.transactionCode} (${formatTakaBn(tt.amount)})", fontSize = 12.sp)
                                            TextButton(onClick = { scope.launch { repo.restoreTransaction(tt.id) } }) { Text("পুনরুদ্ধার") }
                                        }
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Button(onClick = onLogout, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = AppPalette.RoseStrong)) {
                            Text("লগআউট", color = Color.White, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }

    if (showAddCustomer || editingCustomer != null) {
        AddOrEditCustomerDialog(
            initialCustomer = editingCustomer,
            onDismiss = { showAddCustomer = false; editingCustomer = null },
            onSave = { name, phone, wa, addr, note ->
                scope.launch {
                    val res = repo.saveCustomer(account.id, editingCustomer?.id, name, phone, wa, addr, note)
                    res.onSuccess { showAddCustomer = false; editingCustomer = null }
                        .onFailure { Toast.makeText(context, it.message ?: "ত্রুটি", Toast.LENGTH_SHORT).show() }
                }
            }
        )
    }

    txModalMode?.let { (isDue, preCustomerId) ->
        DueOrPaymentDialog(
            isDue = isDue,
            customers = customers,
            balancesByCustomer = balancesByCustomer,
            overdueByCustomer = overdueCustomerIds,
            initialCustomerId = preCustomerId,
            onDismiss = { txModalMode = null },
            onSubmitDue = { cid, amt, repayEpoch, desc ->
                scope.launch {
                    repo.addDue(account.id, cid, amt, today, DhakaDateTime.currentTimeText(), repayEpoch, desc)
                    txModalMode = null
                }
            },
            onSubmitPayment = { cid, amt, desc, nextEpoch ->
                scope.launch {
                    repo.receivePayment(account.id, cid, amt, today, DhakaDateTime.currentTimeText(), desc, nextEpoch)
                    txModalMode = null
                }
            }
        )
    }

    rescheduleCustomer?.let { (cid, cname, amt) ->
        RescheduleDueDateDialog(
            customerName = cname,
            remainingAmountPaisa = amt,
            initialEpochDay = nextDateByCustomer[cid] ?: (today + 7),
            onDismiss = { rescheduleCustomer = null },
            onSave = { newEpoch ->
                scope.launch {
                    repo.updateCustomerRemainingDueDate(cid, newEpoch)
                    rescheduleCustomer = null
                }
            }
        )
    }

    cashModalType?.let { type ->
        CashEntryDialog(
            initialType = type,
            onDismiss = { cashModalType = null },
            onSubmit = { t, amt, cat, desc ->
                scope.launch {
                    repo.addCashEntry(account.id, t, amt, cat, today, DhakaDateTime.currentTimeText(), desc)
                    cashModalType = null
                }
            }
        )
    }

    if (showCalculator) CalculatorDialog(onDismiss = { showCalculator = false })

    if (showShortcutPicker) {
        Dialog(onDismissRequest = { showShortcutPicker = false }) {
            Card(shape = RoundedCornerShape(24.dp)) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text("দ্রুত শর্টকাট বেছে নিন", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Spacer(Modifier.height(10.dp))
                    allShortcuts.forEach { s ->
                        val checked = s.id in activeShortcutIds
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth().clickable {
                                val next = if (checked) activeShortcutIds - s.id else activeShortcutIds + s.id
                                if (next.isNotEmpty()) {
                                    activeShortcutIds = next
                                    prefs.edit().putString("shortcuts_${account.phone}", next.joinToString(",")).apply()
                                }
                            }
                        ) {
                            Checkbox(checked = checked, onCheckedChange = null)
                            Text(s.label, fontSize = 13.sp)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { showShortcutPicker = false },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
                    ) { Text("সম্পন্ন", color = Color.White) }
                }
            }
        }
    }
}

@Composable
private fun KpiBox(
    title: String,
    value: String,
    bg: Color,
    border: Color,
    textColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = bg,
        border = BorderStroke(1.dp, border)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(title, fontSize = 11.sp, color = Color(0xFF475569))
            Spacer(Modifier.height(4.dp))
            Text(value, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = textColor)
        }
    }
}
