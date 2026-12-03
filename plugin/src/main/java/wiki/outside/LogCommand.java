package wiki.outside;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.Locale;
import java.util.function.IntUnaryOperator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import net.runelite.client.chat.ChatColorType;
import net.runelite.client.chat.ChatMessageBuilder;
import net.runelite.client.util.Text;

/**
 * The chat's !outside (12/03/2026, Jace: RuneProfile's "!log nex" shows a player's kill count and what they've had from
 * a boss, from the log they synced; "how do we do that for Outside?"). A player types "!outside nex" ("!outside missing
 * nex" for what they haven't had yet, "!outside" alone for their whole log's count), and each player who sees the line
 * with Outside asks the relay for that page of the typer's collection log as Outside keeps it (GET /log/<channel>?page=,
 * the relay's log.ts: the log their Outside button sent, with the kill counts their updates sent) and writes the answer
 * over the line in their own chat, as RuneProfile's plugin does for !log (CollectionLogCommand): the page, how many of
 * its slots they have, its kill counts, and each item had as its icon, "x3" past one. What the relay refuses (no page,
 * no log yet, friends only, not proven theirs) is its own line, shown as it is.
 *
 * Its own command, not "!log": RuneLite keeps one command a name (ChatCommandManager's map), so a second plugin's !log
 * would take RuneProfile's away from everyone who has both, and switching either off would take it from both.
 * Kept apart from RuneLite so it's tested.
 */
final class LogCommand
{
	static final String COMMAND = "!outside";
	private static final Pattern LINE = Pattern.compile("^!outside(?:\\s+(.*?))?\\s*$", Pattern.CASE_INSENSITIVE);
	private static final Pattern MISSING = Pattern.compile("^missing(?:\\s+(.+))?$", Pattern.CASE_INSENSITIVE);
	/** at most this many characters of a page's words asked */
	static final int PAGE_MOST = 60;
	/** at most this many item icons on a line (the game's busiest page, All Pets, has about 70) */
	static final int ITEMS_MOST = 100;
	/** an answer's kept this long, so a line seen twice (or typed twice) asks once */
	static final long FRESH_MS = 30_000L;
	/** at most this many asked a minute, whoever types it */
	static final int ASKS_A_MINUTE = 30;
	static final String GAP = "  ";

	/** What a line asks: a page's words ("" for the whole log's count) and whether only what's missing from it. */
	static final class Ask
	{
		final String page;
		final boolean missing;

		Ask(String page, boolean missing)
		{
			this.page = page;
			this.missing = missing;
		}
	}

	/** The line as an ask, or null when it isn't one ("!outsider", "!outside missing" with no page). */
	static Ask parse(String message)
	{
		if (message == null)
		{
			return null;
		}
		Matcher m = LINE.matcher(Text.removeTags(message).replace(' ', ' ').trim());
		if (!m.matches())
		{
			return null;
		}
		String words = m.group(1) == null ? "" : m.group(1).trim();
		Matcher miss = MISSING.matcher(words);
		if (miss.matches())
		{
			if (miss.group(1) == null)
			{
				return null;
			}
			return new Ask(clip(miss.group(1).trim()), true);
		}
		return new Ask(clip(words), false);
	}

	private static String clip(String s)
	{
		return s.length() > PAGE_MOST ? s.substring(0, PAGE_MOST) : s;
	}

	/** The relay's address for an ask about a channel. */
	static String url(String relay, String channel, Ask a)
	{
		return relay + "/log/" + channel + (a.page.isEmpty() ? ""
			: "?page=" + java.net.URLEncoder.encode(a.page, java.nio.charset.StandardCharsets.UTF_8));
	}

	/**
	 * The line shown in place of the typed one, in RuneLite's chat colours (setRuneLiteFormatMessage), from the relay's
	 * answer; null for an answer it can't read (the typed line stays). `icon` gives an item's chat icon (-1: none yet,
	 * its name in its place). Every word from the relay goes through ChatMessageBuilder.append, which escapes it, so no tag in it draws.
	 */
	static String reply(JsonObject o, Ask a, String channel, IntUnaryOperator icon, java.util.function.IntFunction<String> name)
	{
		if (o == null)
		{
			return null;
		}
		if (o.has("error") && o.get("error").isJsonPrimitive())
		{
			return new ChatMessageBuilder().append(ChatColorType.NORMAL).append(plain(o.get("error").getAsString(), 200)).build();
		}
		if (a.page.isEmpty())
		{
			if (!whole(o.get("count")))
			{
				return null;
			}
			ChatMessageBuilder b = new ChatMessageBuilder().append(ChatColorType.HIGHLIGHT).append("Outside.wiki/" + channel)
				.append(ChatColorType.NORMAL).append(GAP + "Collection log: ").append(ChatColorType.HIGHLIGHT)
				.append(number(o.get("count").getAsLong()) + (whole(o.get("max")) ? "/" + number(o.get("max").getAsLong()) : ""));
			return b.build();
		}
		if (!o.has("page") || !o.get("page").isJsonPrimitive() || !o.has("items") || !o.get("items").isJsonArray())
		{
			return null;
		}
		JsonArray items = o.getAsJsonArray("items");
		int total = 0, had = 0;
		for (JsonElement e : items)
		{
			if (slot(e) != null)
			{
				total++;
				had += slot(e)[1] > 0 ? 1 : 0;
			}
		}
		ChatMessageBuilder b = new ChatMessageBuilder().append(ChatColorType.HIGHLIGHT).append(plain(o.get("page").getAsString(), 60))
			.append(ChatColorType.NORMAL);
		if (!a.missing)
		{
			b.append(" (" + had + "/" + total + ")");
		}
		else if (had == total)
		{
			b.append(" - completed (" + total + "/" + total + ")");
		}
		else
		{
			b.append(" - missing (" + (total - had) + "/" + total + ")");
		}
		if (o.has("kc") && o.get("kc").isJsonArray())
		{
			for (JsonElement e : o.getAsJsonArray("kc"))
			{
				if (e.isJsonArray() && e.getAsJsonArray().size() == 2 && e.getAsJsonArray().get(0).isJsonPrimitive()
					&& e.getAsJsonArray().get(0).getAsJsonPrimitive().isString() && whole(e.getAsJsonArray().get(1)))
				{
					b.append(ChatColorType.NORMAL).append(GAP + plain(e.getAsJsonArray().get(0).getAsString(), 60) + ": ")
						.append(ChatColorType.HIGHLIGHT).append(number(e.getAsJsonArray().get(1).getAsLong()));
				}
			}
		}
		int shown = 0;
		for (JsonElement e : items)
		{
			int[] s = slot(e);
			if (s == null || (a.missing ? s[1] > 0 : s[1] < 1) || shown++ >= ITEMS_MOST)
			{
				continue;
			}
			b.append(ChatColorType.NORMAL).append(GAP);
			int i = icon.applyAsInt(s[0]);
			if (i >= 0)
			{
				b.img(i);
			}
			else
			{
				b.append(plain(name.apply(s[0]), 60));
			}
			if (s[1] > 1)
			{
				b.append("x" + number(s[1]));
			}
		}
		return b.build();
	}

	/** An [item, how many] slot from the relay, or null when it isn't one. */
	private static int[] slot(JsonElement e)
	{
		if (!e.isJsonArray() || e.getAsJsonArray().size() != 2 || !whole(e.getAsJsonArray().get(0)) || !whole(e.getAsJsonArray().get(1)))
		{
			return null;
		}
		long id = e.getAsJsonArray().get(0).getAsLong(), n = e.getAsJsonArray().get(1).getAsLong();
		return id > 0 && id < 200_000 && n < Integer.MAX_VALUE ? new int[]{(int) id, (int) n} : null;
	}

	private static boolean whole(JsonElement e)
	{
		if (e == null || !e.isJsonPrimitive() || !e.getAsJsonPrimitive().isNumber())
		{
			return false;
		}
		double d = e.getAsDouble();
		return d >= 0 && d == Math.floor(d) && d < 1e12;
	}

	/** Words from the relay as a line holds them: one line, at most `most` long (ChatMessageBuilder.append escapes any
	 *  tag in them, Text.escapeJagex, so none draws). */
	static String plain(String s, int most)
	{
		String t = s == null ? "" : s.replaceAll("[\\x00-\\x1f\\x7f]", " ").trim();
		return t.length() > most ? t.substring(0, most) : t;
	}

	static String number(long n)
	{
		return String.format(Locale.ROOT, "%,d", n);
	}
}
