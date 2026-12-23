package wiki.outside;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;

/**
 * The seconds before a glimpse (12/23/2026; Jace, of drux's new log slot: "the glimpse replay also starts with his
 * collection log item already in his inventory, rather than starting from a couple seconds before").
 *
 * <p>A glimpse starts at the game's line, when what it's of has already happened. So while nothing records and one may
 * start, the last {@link #TICKS} ticks are kept in memory, each as the recording's own lines (where everyone stood, the
 * animations and graphics begun, the items landed) with what was carried and worn and the skills. A glimpse that starts
 * writes them first; otherwise the oldest is let go each tick. Nothing here reaches a file or the relay by itself, and
 * it's emptied when a map loads, on logging out, and anywhere dangerous ({@link Encounters}).
 */
final class GlimpseLead
{
	/** ticks kept: about two and a half seconds */
	static final int TICKS = 4;

	/** One tick kept. */
	static final class Tick
	{
		/** the lines of the tick in their order, its `tick` line last */
		final List<JsonObject> lines;
		/** what was carried and worn as it ended ({id, quantity} pairs), and each skill's {xp, level, boosted} */
		final int[][] inv, worn, stats;

		Tick(List<JsonObject> lines, int[][] inv, int[][] worn, int[][] stats)
		{
			this.lines = lines;
			this.inv = inv;
			this.worn = worn;
			this.stats = stats;
		}

		JsonObject tick()
		{
			return lines.get(lines.size() - 1);
		}
	}

	private final ArrayDeque<Tick> kept = new ArrayDeque<>();
	private List<JsonObject> now = new ArrayList<>();
	/** the items on the ground that landed in the ticks kept, with how many ticks ago */
	private final Map<Object, Integer> landed = new IdentityHashMap<>();

	/** A line of the tick under way. */
	void add(JsonObject line)
	{
		now.add(line);
	}

	/** An item that landed in the tick under way, with its line. */
	void landed(Object item, JsonObject line)
	{
		now.add(line);
		landed.put(item, 0);
	}

	/** Whether an item on the ground landed in the ticks kept (so it wasn't there as they began). */
	boolean fresh(Object item)
	{
		return landed.containsKey(item);
	}

	/** The tick under way ended: its `tick` line, and what was carried, worn and known as it did. */
	void end(JsonObject tick, int[][] inv, int[][] worn, int[][] stats)
	{
		now.add(tick);
		kept.addLast(new Tick(now, inv, worn, stats));
		now = new ArrayList<>();
		while (kept.size() > TICKS)
		{
			kept.removeFirst();
		}
		landed.replaceAll((k, age) -> age + 1);
		landed.values().removeIf(age -> age > TICKS);
	}

	/** The ticks kept, oldest first. */
	List<Tick> ticks()
	{
		return new ArrayList<>(kept);
	}

	/** The lines of the tick under way, its game tick not come yet (a glimpse's own first tick). */
	List<JsonObject> under()
	{
		return new ArrayList<>(now);
	}

	void clear()
	{
		kept.clear();
		now = new ArrayList<>();
		landed.clear();
	}

	static boolean same(int[][] a, int[][] b)
	{
		return Arrays.deepEquals(a, b);
	}

	/** A kept line put at a tick of the recording. */
	static JsonObject at(JsonObject line, int t)
	{
		line.addProperty("t", t);
		return line;
	}

	/** The actor of an index in a tick's list (its npcs or players), or null. */
	static JsonObject actor(JsonObject tick, String list, int index)
	{
		JsonArray all = tick.getAsJsonArray(list);
		for (int i = 0; all != null && i < all.size(); i++)
		{
			JsonObject a = all.get(i).getAsJsonObject();
			JsonObject who = a.getAsJsonObject("who");
			if (who != null && who.has("i") && who.get("i").getAsInt() == index)
			{
				return a;
			}
		}
		return null;
	}

	/** A tick's list with only those whose index the recording knows: one gone before it began has no definition in it. */
	static void only(JsonObject tick, String list, java.util.function.IntPredicate known)
	{
		JsonArray all = tick.getAsJsonArray(list);
		if (all == null)
		{
			return;
		}
		JsonArray left = new JsonArray();
		for (JsonElement a : all)
		{
			JsonObject who = a.getAsJsonObject().getAsJsonObject("who");
			if (who != null && who.has("i") && known.test(who.get("i").getAsInt()))
			{
				left.add(a);
			}
		}
		tick.add(list, left);
	}
}
