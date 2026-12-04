package wiki.outside;

/**
 * Each Nex kill's share of the damage (12/04/2026, Jace: "i'm only doing mass nex and the actual drop rate is much
 * different in mass than it is if you doing small team nex ... is there any possible way for us to calculate many nex
 * kills together based on the contribution and amount of players to accurately represent the dryness for nex items?",
 * then "don't hide nex from dry contribution but let's try to make it as accurate as possible").
 *
 * Jagex on Nex's uniques (Mod Arcane, 23/06/2022, on the OSRS Wiki's Nex page): "It is 1/43 divided by contribution.
 * If two players had 50% contribution then the boss would effectively have two 1/86 rolls ... Additionally the MVP
 * bonus is a 10% bonus to one player"; the wiki: the share is "based on the player's total damage to Nex, her minions,
 * and any reavers". So a kill's chance is its share of 1/43, and the page's dryness counts the shares, not the kills.
 *
 * Read as the Nex Droprate Calculator plugin reads it (github.com/MovEaxEax/nex-droprate-calculator, BSD 2-Clause): in
 * Nex's chamber, every hitsplat on an NPC counts towards the whole, the player's own (isMine) towards theirs; the MVP
 * line ("You were the MVP for this fight") adds 10 to the share's percent, up to 100, as that plugin takes the wiki's
 * "10% bonus". A heal isn't damage. A kill closes at the game's "Your Nex kill count is:" line; what's hit after it is the
 * next kill's. Kept apart from RuneLite so it's tested.
 */
final class NexShare
{
	/** the MVP's bonus to the share (the Nex Droprate Calculator's reading of the wiki's "10% bonus") */
	static final double MVP_BONUS = 0.10;
	/** how long either side of the kill's count line the MVP line still belongs to that kill */
	static final long MVP_MS = 10_000;

	private long own, total;
	private boolean mvp;
	private long mvpAt = Long.MIN_VALUE / 2, lastAt = Long.MIN_VALUE / 2;
	private double last = -1;
	private boolean lastMvp;

	/** a quiet this long between hits: the counting before it wasn't this kill's (they left, or the kill's line was missed) */
	static final long GAP_MS = 90_000;
	private long hitAt = Long.MIN_VALUE / 2;

	/** A hitsplat in Nex's chamber on an NPC: its damage, and whether it was the player's own. */
	synchronized void hit(int amount, boolean mine, long now)
	{
		if (amount <= 0)
		{
			return;
		}
		if (now - hitAt > GAP_MS)
		{
			own = total = 0;
		}
		hitAt = now;
		total += amount;
		if (mine)
		{
			own += amount;
		}
	}

	/** Left the chamber, or a new scene: what was counted isn't a kill's. */
	synchronized void reset()
	{
		own = total = 0;
		mvp = false;
	}

	/**
	 * A game message: the kill's count line closes the kill and gives its share (0 to 1, the MVP's bonus in it), or the
	 * MVP line gives a kill just closed its bonus, returned as the share it adds. Anything else: -1.
	 */
	synchronized double line(String m, long now)
	{
		if (m == null)
		{
			return -1;
		}
		if (m.contains("You were the MVP for this fight"))
		{
			if (last >= 0 && now - lastAt <= MVP_MS)
			{
				// (the kill just closed: its bonus, once; the line said again is nothing, not the next kill's)
				if (lastMvp)
				{
					return -1;
				}
				lastMvp = true;
				double was = last;
				last = Math.min(1, last + MVP_BONUS);
				return last - was;
			}
			mvp = true;
			mvpAt = now;
			return -1;
		}
		if (!m.startsWith("Your Nex kill count is:"))
		{
			return -1;
		}
		if (total <= 0)
		{
			reset();
			return -1;
		}
		double s = Math.min(1, (double) own / total);
		lastMvp = mvp && now - mvpAt <= MVP_MS;
		if (lastMvp)
		{
			s = Math.min(1, s + MVP_BONUS);
		}
		last = s;
		lastAt = now;
		reset();
		return s;
	}

	/** Whether the last value line() gave was a kill closing (true) or an MVP's bonus added to one (false). */
	static boolean closedKill(String m)
	{
		return m != null && m.startsWith("Your Nex kill count is:");
	}
}
