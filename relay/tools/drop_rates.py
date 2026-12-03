"""The wiki's drop rates for the relay's bone-dry badge (12/03/2026; src/badges.ts).

Writes src/drop-rates.ts from ghillie's public/media/outside/drop-rates.json (made there by tools/drop_sources.py from
the OSRS Wiki's drop tables; the same file outside.wiki's pages read), keeping only its simple per-kill chances
("rates": a Wise Old Man metric -> item id -> chance per kill). Run it again when ghillie's file is made again:

    python3 relay/tools/drop_rates.py [--ghillie ../ghillie]

--check says whether src/drop-rates.ts still matches, without writing.
"""
import argparse, json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent.parent
OUT = HERE / "src" / "drop-rates.ts"


def made(src: pathlib.Path) -> str:
    d = json.loads(src.read_text())
    rates = {m: {k: v for k, v in sorted(items.items(), key=lambda kv: int(kv[0]))} for m, items in sorted(d["rates"].items())}
    return (
        "// The wiki's drop rates (" + str(d.get("source", "")).replace("\n", " ") + "; read " + str(d.get("read", "")) + "), for\n"
        "// badges.ts's bone dry. Written by tools/drop_rates.py from ghillie's public/media/outside/drop-rates.json: never by\n"
        "// hand. The text of the OSRS Wiki is CC BY-NC-SA 3.0.\n"
        "export const DROP_RATES: Record<string, Record<string, number>> = " + json.dumps(rates, separators=(",", ":")) + ";\n"
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ghillie", default=str(HERE.parent.parent / "ghillie"))
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    src = pathlib.Path(a.ghillie) / "public" / "media" / "outside" / "drop-rates.json"
    text = made(src)
    if a.check:
        same = OUT.exists() and OUT.read_text() == text
        print("src/drop-rates.ts matches ghillie's" if same else "src/drop-rates.ts differs from ghillie's: run tools/drop_rates.py")
        return 0 if same else 1
    OUT.write_text(text)
    print("wrote", OUT.relative_to(HERE), f"({len(text) // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
