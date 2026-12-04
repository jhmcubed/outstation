package wiki.outside;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import com.google.gson.JsonObject;
import org.junit.Test;

/** Each Nex kill's share of the damage, and the MVP's bonus (NexShare; 12/04/2026). */
public class NexShareTest
{
	private static final String KC = "Your Nex kill count is: 237.";
	private static final String MVP = "You were the MVP for this fight.";

	@Test
	public void aKillsShareIsTheirDamageOverEveryones()
	{
		NexShare n = new NexShare();
		n.hit(30, true, 0);
		n.hit(270, false, 600);
		n.hit(0, true, 1200);                 // (a miss counts for nothing)
		assertEquals(0.1, n.line(KC, 2000), 1e-9);
		assertTrue(NexShare.closedKill(KC));
		// (the next kill starts from nothing)
		n.hit(50, true, 3000);
		n.hit(50, false, 3600);
		assertEquals(0.5, n.line(KC, 4000), 1e-9);
	}

	@Test
	public void theMvpsLineAddsTenEitherSideOfTheKill()
	{
		NexShare n = new NexShare();
		n.hit(40, true, 0);
		n.hit(60, false, 0);
		assertEquals(-1, n.line(MVP, 900), 1e-9);              // (before the count line: kept for it)
		assertEquals(0.5, n.line(KC, 1000), 1e-9);
		n.hit(40, true, 2000);
		n.hit(60, false, 2000);
		assertEquals(0.4, n.line(KC, 3000), 1e-9);
		assertEquals(0.1, n.line(MVP, 3500), 1e-9);            // (after it: the bonus, once)
		assertEquals(-1, n.line(MVP, 3600), 1e-9);
		n.hit(95, true, 4000);
		n.hit(5, false, 4000);
		assertEquals(0.95, n.line(KC, 5000), 1e-9);
		assertEquals(0.05, n.line(MVP, 5100), 1e-9);           // (never past the whole)
		assertEquals(-1, n.line(MVP, 60_000), 1e-9);           // (long after: no kill's)
	}

	@Test
	public void nothingCountedOrAQuietGapIsNoKill()
	{
		NexShare n = new NexShare();
		assertEquals(-1, n.line(KC, 0), 1e-9);
		n.hit(100, true, 0);
		n.hit(100, false, NexShare.GAP_MS + 1);                // (a long quiet: the first hit wasn't this kill's)
		assertEquals(0.0, n.line(KC, NexShare.GAP_MS + 2), 1e-9);
		assertFalse(NexShare.closedKill("Your Vorkath kill count is: 3."));
		assertEquals(-1, n.line("Your Vorkath kill count is: 3.", 0), 1e-9);
	}

	@Test
	public void theSharesKeptWithTheCountsAndReadBack()
	{
		Counts c = new Counts();
		c.shareKill("Nex", 0.1);
		c.shareKill("Nex", 0.4);
		c.shareMore("Nex", 0.1);
		c.shareKill("Nex", 2);                                 // (not a share)
		JsonObject o = c.json();
		assertEquals(2, o.getAsJsonObject("shares").getAsJsonArray("Nex").get(0).getAsInt());
		assertEquals(0.6, o.getAsJsonObject("shares").getAsJsonArray("Nex").get(1).getAsDouble(), 1e-9);
		Counts back = new Counts();
		back.load(o);
		assertEquals(o, back.json());
		JsonObject bad = new JsonObject();
		bad.add("shares", new com.google.gson.JsonParser().parse("{\"Nex\": [2, 5]}"));
		back.load(bad);
		assertEquals(null, back.json());
	}
}
