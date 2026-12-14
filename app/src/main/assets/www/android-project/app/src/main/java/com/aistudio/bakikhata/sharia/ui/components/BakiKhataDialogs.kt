package com.aistudio.bakikhata.sharia.ui.components

import android.app.DatePickerDialog
import android.content.Context
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.aistudio.bakikhata.sharia.data.local.CustomerEntity
import com.aistudio.bakikhata.sharia.data.local.TransactionType
import com.aistudio.bakikhata.sharia.util.DhakaDateTime
import java.time.LocalDate
import java.util.Locale

object AppPalette {
    val NavyDeep = Color(0xFF133A63)
    val NavyMid = Color(0xFF1A4E85)
    val NavyBright = Color(0xFF2161A6)
    val EmeraldSoft = Color(0xFFECFDF5)
    val EmeraldBorder = Color(0xFFA7F3D0)
    val EmeraldStrong = Color(0xFF047857)
    val RoseSoft = Color(0xFFFFF1F2)
    val RoseBorder = Color(0xFFFECDD3)
    val RoseStrong = Color(0xFFBE123C)
    val SkySoft = Color(0xFFF0F9FF)
    val SkyBorder = Color(0xFFBAE6FD)
    val AmberSoft = Color(0xFFFFFBEB)
}

fun formatTakaBn(paisa: Long): String {
    val absVal = kotlin.math.abs(paisa)
    val whole = absVal / 100
    val frac = absVal % 100
    val raw = if (frac == 0L) whole.toString() else "$whole.${frac.toString().padStart(2, '0')}"
    val prefix = if (paisa < 0) "-৳ " else "৳ "
    return prefix + DhakaDateTime.enToBnDigits(raw)
}

fun parseMoneyToPaisa(raw: String): Long? {
    val clean = DhakaDateTime.bnToEnDigits(raw).trim().replace(",", "")
    val d = clean.toDoubleOrNull() ?: return null
    if (d <= 0.0) return null
    return kotlin.math.round(d * 100.0).toLong().takeIf { it > 0L }
}

fun showNativeDatePicker(context: Context, initialEpochDay: Long, onPicked: (Long) -> Unit) {
    val date = LocalDate.ofEpochDay(initialEpochDay)
    DatePickerDialog(
        context,
        { _, year, month, dayOfMonth ->
            onPicked(LocalDate.of(year, month + 1, dayOfMonth).toEpochDay())
        },
        date.year,
        date.monthValue - 1,
        date.dayOfMonth
    ).show()
}

@Composable
fun RosePetalShortcutButton(
    label: String,
    icon: ImageVector,
    petalColor: Color,
    iconTint: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 6.dp, horizontal = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        val petalShape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp)
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(petalShape)
                .background(petalColor)
                .border(1.dp, iconTint.copy(alpha = 0.25f), petalShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = iconTint, modifier = Modifier.size(20.dp))
        }
        Spacer(Modifier.height(5.dp))
        Text(
            text = label,
            fontSize = 11.sp,
            lineHeight = 13.sp,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun RegistrationRecoveryCodesDialog(
    codes: List<String>,
    onCopyAll: () -> Unit,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("আপনার রিকভারি কোড সংরক্ষণ করুন", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppPalette.NavyDeep)
                Spacer(Modifier.height(6.dp))
                Text(
                    "ভবিষ্যতে পিন ভুলে গেলে এই কোডগুলো ব্যবহার করে পিন রিসেট করতে পারবেন। কোডগুলো সেটিংসেও সেভ থাকবে।",
                    fontSize = 12.sp,
                    color = Color(0xFF475569)
                )
                Spacer(Modifier.height(12.dp))
                codes.chunked(2).forEach { pair ->
                    Row(modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        pair.forEach { code ->
                            Surface(
                                modifier = Modifier.weight(1f),
                                shape = RoundedCornerShape(10.dp),
                                color = AppPalette.EmeraldSoft
                            ) {
                                Text(
                                    text = code,
                                    modifier = Modifier.padding(vertical = 8.dp, horizontal = 8.dp),
                                    fontFamily = FontFamily.Monospace,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    color = AppPalette.EmeraldStrong,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(onClick = onCopyAll, modifier = Modifier.weight(1f)) {
                        Text("সব কপি")
                    }
                    Button(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
                    ) {
                        Text("অ্যাপ শুরু করুন", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun AddOrEditCustomerDialog(
    initialCustomer: CustomerEntity? = null,
    onDismiss: () -> Unit,
    onSave: (name: String, phone: String, whatsapp: String, address: String, note: String) -> Unit
) {
    var name by remember { mutableStateOf(initialCustomer?.name ?: "") }
    var phone by remember { mutableStateOf(initialCustomer?.phone ?: "") }
    var whatsapp by remember { mutableStateOf(initialCustomer?.whatsappPhone ?: "") }
    var address by remember { mutableStateOf(initialCustomer?.address ?: "") }
    var note by remember { mutableStateOf(initialCustomer?.note ?: "") }
    var err by remember { mutableStateOf("") }

    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(20.dp).verticalScroll(rememberScrollState())) {
                Text(
                    if (initialCustomer == null) "নতুন কাস্টমার যোগ" else "কাস্টমার সম্পাদনা",
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp
                )
                Spacer(Modifier.height(12.dp))
                if (err.isNotEmpty()) {
                    Text(err, color = AppPalette.RoseStrong, fontSize = 12.sp)
                    Spacer(Modifier.height(6.dp))
                }
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("কাস্টমারের নাম *") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = { Text("মোবাইল নম্বর (01XXXXXXXXX)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = whatsapp,
                    onValueChange = { whatsapp = it },
                    label = { Text("WhatsApp নম্বর (ঐচ্ছিক)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("ঠিকানা") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("নোট") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                    TextButton(onClick = onDismiss) { Text("বাতিল") }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = {
                            if (name.trim().isEmpty()) {
                                err = "কাস্টমারের নাম দেওয়া আবশ্যক"
                            } else {
                                onSave(name, phone, whatsapp, address, note)
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
                    ) {
                        Text("সংরক্ষণ করুন", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun DueOrPaymentDialog(
    isDue: Boolean,
    customers: List<CustomerEntity>,
    balancesByCustomer: Map<String, Long>,
    overdueByCustomer: Set<String>,
    initialCustomerId: String?,
    onDismiss: () -> Unit,
    onSubmitDue: (customerId: String, amountPaisa: Long, repayEpochDay: Long, desc: String) -> Unit,
    onSubmitPayment: (customerId: String, amountPaisa: Long, desc: String, nextRepayEpochDay: Long?) -> Unit
) {
    val context = LocalContext.current
    val today = remember { DhakaDateTime.todayEpochDay() }
    var selectedCustomerId by remember { mutableStateOf(initialCustomerId ?: customers.firstOrNull()?.id.orEmpty()) }
    var amountInput by remember { mutableStateOf("") }
    var descInput by remember { mutableStateOf("") }
    var dueRepayEpoch by remember { mutableLongStateOf(today + 7) }
    var enablePartialNewDate by remember {
        mutableStateOf(!isDue && selectedCustomerId in overdueByCustomer)
    }
    var partialNewEpoch by remember { mutableLongStateOf(today + 7) }
    var err by remember { mutableStateOf("") }

    val currentBalancePaisa = balancesByCustomer[selectedCustomerId] ?: 0L
    val parsedPaisa = parseMoneyToPaisa(amountInput) ?: 0L
    val remainingAfterPay = (currentBalancePaisa - parsedPaisa).coerceAtLeast(0L)
    val isPartial = !isDue && parsedPaisa in 1..currentBalancePaisa && remainingAfterPay > 0L

    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(20.dp).verticalScroll(rememberScrollState())) {
                Text(
                    if (isDue) "বাকি যোগ করুন" else "টাকা গ্রহণ (পরিশোধ)",
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp,
                    color = if (isDue) AppPalette.RoseStrong else AppPalette.EmeraldStrong
                )
                Spacer(Modifier.height(10.dp))
                if (err.isNotEmpty()) {
                    Text(err, color = AppPalette.RoseStrong, fontSize = 12.sp)
                    Spacer(Modifier.height(6.dp))
                }

                var menuExpanded by remember { mutableStateOf(false) }
                val selectedCustomer = customers.find { it.id == selectedCustomerId }
                Box {
                    OutlinedButton(
                        onClick = { menuExpanded = true },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(
                            text = selectedCustomer?.let { "${it.name} (${formatTakaBn(balancesByCustomer[it.id] ?: 0L)})" }
                                ?: "কাস্টমার বেছে নিন",
                            modifier = Modifier.weight(1f),
                            textAlign = TextAlign.Start
                        )
                        Icon(Icons.Default.ArrowDropDown, null)
                    }
                    DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                        customers.forEach { c ->
                            DropdownMenuItem(
                                text = { Text("${c.name} — ${formatTakaBn(balancesByCustomer[c.id] ?: 0L)}") },
                                onClick = {
                                    selectedCustomerId = c.id
                                    if (!isDue && c.id in overdueByCustomer) enablePartialNewDate = true
                                    menuExpanded = false
                                }
                            )
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = amountInput,
                    onValueChange = { amountInput = it },
                    label = { Text("টাকার পরিমাণ (৳) *") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )

                if (!isDue && currentBalancePaisa > 0L) {
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        TextButton(onClick = {
                            val whole = currentBalancePaisa / 100
                            val frac = currentBalancePaisa % 100
                            amountInput = if (frac == 0L) whole.toString() else "$whole.${frac.toString().padStart(2, '0')}"
                        }) {
                            Text("সম্পূর্ণ পরিশোধ (${formatTakaBn(currentBalancePaisa)})", fontSize = 11.sp)
                        }
                        if (parsedPaisa in 1..currentBalancePaisa) {
                            Text(
                                "বাকি থাকবে: ${formatTakaBn(remainingAfterPay)}",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (remainingAfterPay > 0L) AppPalette.RoseStrong else AppPalette.EmeraldStrong
                            )
                        }
                    }
                }

                if (isDue) {
                    Spacer(Modifier.height(10.dp))
                    Text("পরিশোধের নির্ধারিত তারিখ:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(4.dp))
                    OutlinedButton(
                        onClick = { showNativeDatePicker(context, dueRepayEpoch) { dueRepayEpoch = it } },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Default.CalendarMonth, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(DhakaDateTime.formatReadableBn(dueRepayEpoch))
                    }
                }

                if (isPartial) {
                    Spacer(Modifier.height(10.dp))
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = AppPalette.SkySoft,
                        border = BorderStroke(1.dp, AppPalette.SkyBorder)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Checkbox(checked = enablePartialNewDate, onCheckedChange = { enablePartialNewDate = it })
                                Text(
                                    "অবশিষ্ট ${formatTakaBn(remainingAfterPay)} পরিশোধের নতুন তারিখ সেট করুন",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppPalette.NavyDeep
                                )
                            }
                            if (enablePartialNewDate) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                                    listOf(3 to "+৩ দিন", 7 to "+৭ দিন", 15 to "+১৫ দিন").forEach { (d, lbl) ->
                                        AssistChip(
                                            onClick = { partialNewEpoch = today + d },
                                            label = { Text(lbl, fontSize = 11.sp) }
                                        )
                                    }
                                }
                                OutlinedButton(
                                    onClick = { showNativeDatePicker(context, partialNewEpoch) { partialNewEpoch = it } },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.CalendarMonth, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(DhakaDateTime.formatReadableBn(partialNewEpoch), fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = descInput,
                    onValueChange = { descInput = it },
                    label = { Text("বিবরণ / পণ্যের নাম") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                    TextButton(onClick = onDismiss) { Text("বাতিল") }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = {
                            if (selectedCustomerId.isEmpty()) {
                                err = "কাস্টমার নির্বাচন করুন"
                                return@Button
                            }
                            if (parsedPaisa <= 0L) {
                                err = "সঠিক টাকার পরিমাণ দিন"
                                return@Button
                            }
                            if (!isDue && parsedPaisa > currentBalancePaisa) {
                                err = "পরিশোধের টাকা বর্তমান বাকির চেয়ে বেশি হতে পারবে না"
                                return@Button
                            }
                            if (isDue) {
                                onSubmitDue(selectedCustomerId, parsedPaisa, dueRepayEpoch, descInput)
                            } else {
                                onSubmitPayment(
                                    selectedCustomerId,
                                    parsedPaisa,
                                    descInput,
                                    if (isPartial && enablePartialNewDate) partialNewEpoch else null
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isDue) AppPalette.RoseStrong else AppPalette.EmeraldStrong
                        )
                    ) {
                        Text(if (isDue) "বাকি সংরক্ষণ" else "টাকা গ্রহণ", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun RescheduleDueDateDialog(
    customerName: String,
    remainingAmountPaisa: Long,
    initialEpochDay: Long,
    onDismiss: () -> Unit,
    onSave: (Long) -> Unit
) {
    val context = LocalContext.current
    val today = remember { DhakaDateTime.todayEpochDay() }
    var chosenEpoch by remember { mutableLongStateOf(if (initialEpochDay >= today) initialEpochDay else today + 7) }

    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("বাকি টাকার নতুন তারিখ সেট করুন", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppPalette.NavyDeep)
                Spacer(Modifier.height(4.dp))
                Text(
                    "$customerName · অবশিষ্ট: ${formatTakaBn(remainingAmountPaisa)}",
                    fontSize = 12.sp,
                    color = AppPalette.RoseStrong,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(3 to "+৩ দিন", 7 to "+৭ দিন", 15 to "+১৫ দিন", 30 to "+১ মাস").forEach { (d, lbl) ->
                        FilterChip(
                            selected = chosenEpoch == today + d,
                            onClick = { chosenEpoch = today + d },
                            label = { Text(lbl, fontSize = 11.sp) }
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = { showNativeDatePicker(context, chosenEpoch) { chosenEpoch = it } },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(Icons.Default.CalendarMonth, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("ক্যালেন্ডার: ${DhakaDateTime.formatReadableBn(chosenEpoch)}")
                }
                Spacer(Modifier.height(16.dp))
                Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                    TextButton(onClick = onDismiss) { Text("বাতিল") }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = { onSave(chosenEpoch) },
                        colors = ButtonDefaults.buttonColors(containerColor = AppPalette.NavyMid)
                    ) {
                        Text("তারিখ সেভ করুন", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun CashEntryDialog(
    initialType: TransactionType,
    onDismiss: () -> Unit,
    onSubmit: (type: TransactionType, amountPaisa: Long, category: String, desc: String) -> Unit
) {
    var txType by remember { mutableStateOf(initialType) }
    var amountInput by remember { mutableStateOf("") }
    var category by remember { mutableStateOf(if (initialType == TransactionType.CASH_IN) "দোকান বিক্রি" else "মালামাল কেনা") }
    var desc by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }

    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("দৈনিক আয় ও ব্যয় যোগ", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = txType == TransactionType.CASH_IN,
                        onClick = { txType = TransactionType.CASH_IN; category = "দোকান বিক্রি" },
                        label = { Text("নগদ আয়") }
                    )
                    FilterChip(
                        selected = txType == TransactionType.EXPENSE,
                        onClick = { txType = TransactionType.EXPENSE; category = "মালামাল কেনা" },
                        label = { Text("খরচ") }
                    )
                }
                if (err.isNotEmpty()) {
                    Text(err, color = AppPalette.RoseStrong, fontSize = 12.sp)
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = amountInput,
                    onValueChange = { amountInput = it },
                    label = { Text("টাকার পরিমাণ (৳) *") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = category, onValueChange = { category = it }, label = { Text("খাত / ক্যাটাগরি") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(value = desc, onValueChange = { desc = it }, label = { Text("বিবরণ") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                    TextButton(onClick = onDismiss) { Text("বাতিল") }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = {
                            val p = parseMoneyToPaisa(amountInput)
                            if (p == null) {
                                err = "সঠিক টাকার পরিমাণ দিন"
                            } else {
                                onSubmit(txType, p, category, desc)
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (txType == TransactionType.CASH_IN) AppPalette.EmeraldStrong else AppPalette.RoseStrong
                        )
                    ) {
                        Text("সংরক্ষণ", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun CalculatorDialog(onDismiss: () -> Unit) {
    var display by remember { mutableStateOf("0") }
    var firstOperand by remember { mutableStateOf<Double?>(null) }
    var pendingOp by remember { mutableStateOf<String?>(null) }
    var resetNext by remember { mutableStateOf(false) }

    fun pressDigit(d: String) {
        display = if (resetNext || display == "0") {
            resetNext = false
            if (d == ".") "0." else d
        } else if (d == "." && display.contains(".")) {
            display
        } else {
            display + d
        }
    }

    fun applyOp(op: String) {
        val cur = display.toDoubleOrNull() ?: 0.0
        if (firstOperand != null && pendingOp != null && !resetNext) {
            val res = when (pendingOp) {
                "+" -> firstOperand!! + cur
                "-" -> firstOperand!! - cur
                "×" -> firstOperand!! * cur
                "÷" -> if (cur != 0.0) firstOperand!! / cur else 0.0
                else -> cur
            }
            val clean = if (res % 1.0 == 0.0) res.toLong().toString() else String.format(Locale.US, "%.2f", res)
            display = clean
            firstOperand = res
        } else {
            firstOperand = cur
        }
        pendingOp = op
        resetNext = true
    }

    fun evaluate() {
        val cur = display.toDoubleOrNull() ?: 0.0
        val a = firstOperand ?: return
        val res = when (pendingOp) {
            "+" -> a + cur
            "-" -> a - cur
            "×" -> a * cur
            "÷" -> if (cur != 0.0) a / cur else 0.0
            else -> cur
        }
        display = if (res % 1.0 == 0.0) res.toLong().toString() else String.format(Locale.US, "%.2f", res)
        firstOperand = null
        pendingOp = null
        resetNext = true
    }

    Dialog(onDismissRequest = onDismiss) {
        Card(shape = RoundedCornerShape(24.dp)) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("ক্যালকুলেটর", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, null) }
                }
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    color = Color(0xFFF1F5F9)
                ) {
                    Text(
                        text = DhakaDateTime.enToBnDigits(display),
                        modifier = Modifier.padding(16.dp),
                        fontSize = 28.sp,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.End,
                        fontFamily = FontFamily.Monospace
                    )
                }
                Spacer(Modifier.height(10.dp))
                val rows = listOf(
                    listOf("C", "⌫", "÷", "×"),
                    listOf("7", "8", "9", "-"),
                    listOf("4", "5", "6", "+"),
                    listOf("1", "2", "3", "="),
                    listOf("00", "0", ".")
                )
                rows.forEach { r ->
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        r.forEach { key ->
                            Button(
                                onClick = {
                                    when (key) {
                                        "C" -> { display = "0"; firstOperand = null; pendingOp = null; resetNext = false }
                                        "⌫" -> display = if (display.length <= 1) "0" else display.dropLast(1)
                                        "+", "-", "×", "÷" -> applyOp(key)
                                        "=" -> evaluate()
                                        else -> pressDigit(key)
                                    }
                                },
                                modifier = Modifier.weight(1f).height(48.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = when (key) {
                                        "=" -> AppPalette.NavyMid
                                        "C" -> AppPalette.RoseSoft
                                        "+", "-", "×", "÷" -> AppPalette.SkySoft
                                        else -> Color(0xFFF8FAFC)
                                    },
                                    contentColor = when (key) {
                                        "=" -> Color.White
                                        "C" -> AppPalette.RoseStrong
                                        "+", "-", "×", "÷" -> AppPalette.NavyDeep
                                        else -> Color(0xFF0F172A)
                                    }
                                )
                            ) {
                                Text(DhakaDateTime.enToBnDigits(key), fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}
