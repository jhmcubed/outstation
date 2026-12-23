package wiki.outside;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import java.util.List;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

/** The seconds before a glimpse (12/23/2026): the last ticks kept, oldest first, and nothing older. */
public class GlimpseLeadTest
{
	private static final int[][] NONE = {{-1, 0}}, TROUSERS = {{24876, 1}}, STATS = {{100, 1, 1}};

	private static JsonObject tick(int cycle, int... npcs)
	{
		JsonObject t = EncounterSnap.line("tick", 0, cycle);
		JsonArray all = new JsonArray();
		for (int i : npcs)
		{
			JsonObject who = new JsonObject();
			who.addProperty("k", "npc");
			who.addProperty("i", i);
			JsonObject a = new JsonObject();
			a.add("who", who);
			all.add(a);
		}
		t.add("npcs", all);
		return t;
	}

	@Test
	public void theLastTicksAndNoMore()
	{
		GlimpseLead lead = new GlimpseLead();
		for (int k = 0; k < 10; k++)
		{
			lead.add(EncounterSnap.line("anim", 0, 30 * k - 3));
			lead.end(tick(30 * k), k < 9 ? NONE : TROUSERS, NONE, STATS);
		}
		List<GlimpseLead.Tick> kept = lead.ticks();
		assertEquals(GlimpseLead.TICKS, kept.size());
		assertEquals(30 * (10 - GlimpseLead.TICKS), kept.get(0).tick().get("c").getAsInt());
		assertEquals(2, kept.get(0).lines.size());
		assertFalse(GlimpseLead.same(kept.get(0).inv, kept.get(GlimpseLead.TICKS - 1).inv));
		assertTrue(GlimpseLead.same(kept.get(0).inv, new int[][]{{-1, 0}}));
		lead.add(EncounterSnap.line("anim", 0, 301));
		assertEquals(1, lead.under().size());
		lead.clear();
		assertTrue(lead.ticks().isEmpty() && lead.under().isEmpty());
	}

	@Test
	public void anItemIsFreshWhileItsTickIsKept()
	{
		GlimpseLead lead = new GlimpseLead();
		Object item = new Object();
		lead.landed(item, EncounterSnap.line("item", 0, 1));
		for (int k = 0; k < GlimpseLead.TICKS; k++)
		{
			lead.end(tick(30 * k), NONE, NONE, STATS);
			assertTrue(lead.fresh(item));
		}
		lead.end(tick(999), NONE, NONE, STATS);
		assertFalse(lead.fresh(item));
	}

	@Test
	public void anActorGoneSinceIsLeftOut()
	{
		JsonObject t = tick(1, 5, 7);
		assertNotNull(GlimpseLead.actor(t, "npcs", 7));
		GlimpseLead.only(t, "npcs", i -> i == 5);
		assertNull(GlimpseLead.actor(t, "npcs", 7));
		assertEquals(1, t.getAsJsonArray("npcs").size());
	}
}
