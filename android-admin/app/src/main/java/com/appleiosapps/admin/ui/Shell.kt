package com.appleiosapps.admin.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Badge
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.Row
import androidx.compose.ui.Alignment
import com.appleiosapps.admin.data.Store

/** Where the app is: the bottom tab, plus screens opened on top of it (a chat, a visitor, a quote…). */
sealed interface Route {
    data class Conversation(val id: String) : Route
    data class Visitor(val id: String) : Route
    data class QuoteDetail(val id: Int) : Route
    data object Insights : Route
    data object Records : Route
}

enum class Tab(val label: String, val icon: String) { Chats("Chats", "💬"), Live("Live", "🟢"), Overview("Overview", "📊"), Quotes("Quotes", "⭐"), More("More", "☰") }

class Nav {
    var tab by mutableStateOf(Tab.Chats)
    val stack = mutableStateListOf<Route>()
    fun push(r: Route) { if (stack.lastOrNull() != r) stack.add(r) }
    fun pop() { if (stack.isNotEmpty()) stack.removeAt(stack.lastIndex) }

    /** Opens what a notification, shortcut or widget asked for. */
    fun open(target: String?) {
        when {
            target == null -> return
            target.startsWith("chat/") -> { tab = Tab.Chats; stack.clear(); push(Route.Conversation(target.removePrefix("chat/"))) }
            target == "chats" -> { tab = Tab.Chats; stack.clear() }
            target == "visitors" -> { tab = Tab.Live; stack.clear() }
            target == "overview" -> { tab = Tab.Overview; stack.clear() }
            target == "inquiries" -> { tab = Tab.Quotes; stack.clear() }
            target == "analytics" -> { tab = Tab.More; stack.clear(); push(Route.Insights) }
            target == "records" -> { tab = Tab.More; stack.clear(); push(Route.Records) }
        }
    }
}

@Composable
fun AdminApp(nav: Nav, onSignOut: () -> Unit, onSettings: () -> Unit) {
    val chats by Store.chats.collectAsState()
    val visitors by Store.visitors.collectAsState()
    val top = nav.stack.lastOrNull()
    BackHandler(enabled = top != null) { nav.pop() }
    BackHandler(enabled = top == null && nav.tab != Tab.Chats) { nav.tab = Tab.Chats }

    AnimatedContent(top, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "screen") { route ->
        when (route) {
            is Route.Conversation -> ConversationScreen(route.id, nav)
            is Route.Visitor -> VisitorDetailScreen(route.id, nav)
            is Route.QuoteDetail -> QuoteDetailScreen(route.id, nav)
            Route.Insights -> InsightsScreen(nav)
            Route.Records -> RecordsScreen(nav)
            null -> Scaffold(
                containerColor = C.page,
                bottomBar = {
                    NavigationBar(containerColor = Color.White, tonalElevation = 0.dp) {
                        Tab.entries.forEach { t ->
                            val badge = when (t) {
                                Tab.Chats -> chats.values.count { it.status == "open" && (it.mode == "waiting" || it.unread > 0) }
                                Tab.Live -> visitors.size
                                else -> 0
                            }
                            NavigationBarItem(
                                selected = nav.tab == t, onClick = { nav.tab = t },
                                icon = {
                                    BadgedBox(badge = { if (badge > 0) Badge(containerColor = if (t == Tab.Live) Color(0xFF22C55E) else C.pink) { Text("$badge") } }) {
                                        Text(t.icon, fontSize = 20.sp)
                                    }
                                },
                                label = { Text(t.label, fontWeight = if (nav.tab == t) FontWeight.Bold else FontWeight.Normal, fontSize = 12.sp) },
                                colors = NavigationBarItemDefaults.colors(indicatorColor = C.violetSoft, selectedTextColor = C.violet, unselectedTextColor = C.ink2),
                            )
                        }
                    }
                },
            ) { pad ->
                // The bottom tab bar already sits above Android's buttons, so screens inside it don't add that space again.
                Box(Modifier.fillMaxSize().padding(pad).consumeWindowInsets(pad)) {
                    when (nav.tab) {
                        Tab.Chats -> ChatsScreen(nav)
                        Tab.Live -> LiveScreen(nav)
                        Tab.Overview -> OverviewScreen(nav)
                        Tab.Quotes -> QuotesScreen(nav)
                        Tab.More -> MoreScreen(nav, onSettings = onSettings, onSignOut = onSignOut)
                    }
                }
            }
        }
    }
}


/** Screen title row used at the top of each tab. */
@Composable
fun TabHeader(title: String, sub: String? = null, trailing: @Composable () -> Unit = {}) {
    Row(
        Modifier.padding(start = 20.dp, end = 16.dp, top = 14.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 28.sp, fontWeight = FontWeight.Bold, color = C.ink)
            if (sub != null) Text(sub, fontSize = 13.sp, color = C.ink2)
        }
        trailing()
    }
}

