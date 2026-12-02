package com.segmiq.solarcare.ui.navigation

import com.segmiq.solarcare.domain.LinkTarget
import org.junit.Assert.*
import org.junit.Test

class DestinationTest {
    @Test fun routesAreUniqueAndResolvable() {
        val routes = Destination.entries.map { it.route }
        assertEquals(routes.size, routes.toSet().size)
        Destination.entries.forEach { assertEquals(it, Destination.fromRoute(it.route)) }
        assertNull(Destination.fromRoute("unknown"))
    }

    @Test fun detailPathsAcceptOnlySafeIds() {
        assertEquals("invoice/INV-A-1004", Destination.INVOICE.path("INV-A-1004"))
        assertEquals("request/DEMO-SR-101", Destination.REQUEST.path("DEMO-SR-101"))
        listOf("", "../home", "a/b", "id?x=1", "x".repeat(65), "space id").forEach { bad ->
            assertThrows(IllegalArgumentException::class.java) { Destination.DOCUMENT.path(bad) }
        }
        assertThrows(IllegalArgumentException::class.java) { Destination.HOME.path("abc") }
    }

    @Test fun onlyDetailRoutesTakeAnId() {
        assertEquals(setOf(Destination.DOCUMENT, Destination.INVOICE, Destination.REQUEST), Destination.entries.filter { it.hasId }.toSet())
    }

    @Test fun topLevelTabsCoverEachGroupOnce() {
        assertEquals(NavGroup.entries.toSet(), topDestinations.map { it.group }.toSet())
        assertEquals(topDestinations.size, topDestinations.map { it.group }.toSet().size)
        assertTrue(Destination.HOME.isTopLevel)
        assertFalse(Destination.INVOICE.isTopLevel)
    }

    @Test fun notificationLinksResolveToDestinations() {
        assertEquals(Destination.INVOICE to "INV-B-2002", LinkTarget.INVOICE.destination("INV-B-2002"))
        assertEquals(Destination.BATTERY to null, LinkTarget.BATTERY.destination(null))
        assertNull(LinkTarget.REQUEST.destination(null))
        LinkTarget.entries.forEach { target -> target.destination("X1")?.let { (d, id) -> if (id != null) assertTrue(d.hasId) } }
    }
}
