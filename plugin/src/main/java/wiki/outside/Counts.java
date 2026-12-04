package wiki.outside;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Kill counts and clue counts as the game's chat says them (11/16/2026, Jace: field reports for Hub players without
 * Dink): "Your Vorkath kill count is: 418", "You have completed 152 hard Treasure Trails." Kept per account on this
 * RuneLite's profile and sent with each update (OutsidePlugin.read, "kc"); the relay reports a count that's gone up.
 * The patterns are Dink's (github.com/pajlads/DinkPlugin: KillCountNotifier, ClueNotifier; BSD 2-Clause, Copyright (c)
 * 2022, pajlads), as the whole plugin's Reports reads them. Kept apart from RuneLite so it's tested.
 */
final class Counts
{
	private static final Pattern KILL = Pattern.compile("^Your (?:completed )?(.+?) (?:(?:kill|chest|completion|harvest|success) )?count is: ?(?:@[A-Za-z0-9_]+@)?([\\d,]+)\\b.*$");
	private static final Pattern CLUE = Pattern.compile("^You have completed ([\\d,]+) (beginner|easy|medium|hard|elite|master) Treasure Trails?\\.?\\s*$",
		Pattern.CASE_INSENSITIVE);
	/** at most this many bosses kept (the game has fewer) */
	static final int MOST = 250;
	/** the most a count can say */
	static final int TOP = 10_000_000;
	/** never kept or sent: a Wilderness boss's count says where they've been (the relay's WILDERNESS_BOSSES, the same) */
	private static final String[] WILDERNESS = {"artio", "callisto", "calvar'ion", "chaos elemental", "chaos fanatic",
		"crazy archaeologist", "scorpia", "spindel", "venenatis", "vet'ion", "king black dragon", "revenant"};

	private final Map<String, Integer> kills = new TreeMap<>();
	private final Map<String, Integer> clues = new TreeMap<>();
	// hub:cut nexshare
	/** (12/04/2026, NexShare) a boss's kills whose share of the damage was measured, and those shares added up: what the
	 *  page counts a kill's chance from where the chance is split by contribution (Nex) */
	private final Map<String, double[]> shares = new TreeMap<>();

	/** A kill's share measured (0 to 1): one more kill counted, its share added. */
	synchronized void shareKill(String boss, double share)
	{
		if (!(share >= 0 && share <= 1) || (!shares.containsKey(boss) && shares.size() >= MOST))
		{
			return;
		}
		double[] a = shares.computeIfAbsent(boss, b -> new double[2]);
		if (a[0] >= TOP)
		{
			return;
		}
		a[0] += 1;
		a[1] += share;
	}

	/** A bonus added to the last kill's share (the MVP's), never past the kills counted. */
	synchronized void shareMore(String boss, double more)
	{
		double[] a = shares.get(boss);
		if (a != null && more > 0)
		{
			a[1] = Math.min(a[0], a[1] + more);
		}
	}
	// hub:end nexshare

	/** A game message read: true when it changed a count. */
	synchronized boolean take(String line)
	{
		if (line == null)
		{
			return false;
		}
		String m = line.trim();
		Matcher k = KILL.matcher(m);
		if (k.matches())
		{
			String boss = k.group(1).trim();
			return !wilderness(boss) && put(kills, boss, number(k.group(2)));
		}
		Matcher c = CLUE.matcher(m);
		if (c.matches())
		{
			return put(clues, c.group(2).toLowerCase(Locale.ROOT), number(c.group(1)));
		}
		return false;
	}

	static boolean wilderness(String boss)
	{
		String b = boss.toLowerCase(Locale.ROOT);
		for (String w : WILDERNESS)
		{
			if (b.startsWith(w))
			{
				return true;
			}
		}
		return false;
	}

	private static boolean put(Map<String, Integer> to, String name, int n)
	{
		if (name.isEmpty() || name.length() > 60 || n < 0 || n > TOP || (!to.containsKey(name) && to.size() >= MOST))
		{
			return false;
		}
		Integer was = to.put(name, n);
		return was == null || was != n;
	}

	private static int number(String s)
	{
		try
		{
			return Integer.parseInt(s.replace(",", ""));
		}
		catch (NumberFormatException e)
		{
			return -1;
		}
	}

	/** {"kills": {boss: n}, "clues": {tier: n}}, or null with none. */
	synchronized JsonObject json()
	{
		// hub:cut nexshare
		if (kills.isEmpty() && clues.isEmpty() && shares.isEmpty())
		{
			return null;
		}
		// hub:end nexshare
		// hub:only if (kills.isEmpty() && clues.isEmpty())
		// hub:only {
		// hub:only 	return null;
		// hub:only }
		JsonObject o = new JsonObject(), k = new JsonObject(), c = new JsonObject();
		kills.forEach(k::addProperty);
		clues.forEach(c::addProperty);
		o.add("kills", k);
		o.add("clues", c);
		// hub:cut nexshare
		// ({"Nex": [kills measured, their shares added up]}, the sum to four places)
		if (!shares.isEmpty())
		{
			JsonObject sh = new JsonObject();
			shares.forEach((b, a) ->
			{
				com.google.gson.JsonArray x = new com.google.gson.JsonArray();
				x.add((int) a[0]);
				x.add(Math.round(a[1] * 10000) / 10000.0);
				sh.add(b, x);
			});
			o.add("shares", sh);
		}
		// hub:end nexshare
		return o;
	}

	/** The counts as kept (json()'s shape); anything else leaves them empty. */
	synchronized void load(JsonObject o)
	{
		kills.clear();
		clues.clear();
		// hub:cut nexshare
		shares.clear();
		// hub:end nexshare
		if (o == null)
		{
			return;
		}
		// hub:cut nexshare
		if (o.has("shares") && o.get("shares").isJsonObject())
		{
			for (Map.Entry<String, JsonElement> e : o.getAsJsonObject("shares").entrySet())
			{
				try
				{
					com.google.gson.JsonArray a = e.getValue().getAsJsonArray();
					int m = a.get(0).getAsInt();
					double sum = a.get(1).getAsDouble();
					if (m > 0 && m <= TOP && sum >= 0 && sum <= m && shares.size() < MOST)
					{
						shares.put(e.getKey(), new double[]{m, sum});
					}
				}
				catch (RuntimeException ignored)
				{
					// (not its shape: left out)
				}
			}
		}
		// hub:end nexshare
		for (String part : new String[]{"kills", "clues"})
		{
			if (!o.has(part) || !o.get(part).isJsonObject())
			{
				continue;
			}
			for (Map.Entry<String, JsonElement> e : o.getAsJsonObject(part).entrySet())
			{
				try
				{
					if (!part.equals("kills") || !wilderness(e.getKey()))
					{
						put(part.equals("kills") ? kills : clues, e.getKey(), e.getValue().getAsInt());
					}
				}
				catch (RuntimeException ignored)
				{
				}
			}
		}
	}
}
