package wiki.outside;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.EnumMap;
import java.util.Map;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

/** The boss table against its write-up, both here only: the Hub's cut has no docs folder (hub_cut.py's SKIP). */
public class EncounterBossesDocTest
{
	/** The write-up (plugin/docs/encounter-bosses.md): a row in its table for each of the table's, and its counts. */
	@Test
	public void theWriteUpIsTheTable() throws Exception
	{
		Path doc = Paths.get("docs", "encounter-bosses.md");
		String text = new String(Files.readAllBytes(doc), StandardCharsets.UTF_8);
		for (EncounterBosses.Boss b : EncounterBosses.ALL)
		{
			assertTrue(b.name + ": its row in the write-up", text.contains("\n| " + b.name + " | "));
		}
		Map<EncounterBosses.Start, Integer> starts = new EnumMap<>(EncounterBosses.Start.class);
		Map<EncounterBosses.End, Integer> ends = new EnumMap<>(EncounterBosses.End.class);
		for (EncounterBosses.Boss b : EncounterBosses.ALL)
		{
			starts.merge(b.start, 1, Integer::sum);
			ends.merge(b.end, 1, Integer::sum);
		}
		assertEquals(70, EncounterBosses.ALL.size());
		assertEquals("{ENTRY=6, PLACE=30, FIGHT=15, OWN=4, NEVER=15}", starts.toString());
		assertEquals("{KILL=41, LAST=1, WAVES=3, CHEST=2, RUN=3, RAID=4, DELVE=1, NONE=15}", ends.toString());
	}
}
