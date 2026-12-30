"""Build site/data/recipes.json from Anita's recipe library page.

Usage:
    python3 scripts/build_recipes.py                 # fetch https://anitaetc.com/recipes
    python3 scripts/build_recipes.py page.html       # use a saved copy

Keeps only what the planner needs: title, course, time, yield, ingredient
lines, and parsed ingredients. Instructions and photos are left out; each
recipe links back to the library for the full method.
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

SOURCE_URL = "https://anitaetc.com/recipes"
OUT = Path(__file__).resolve().parent.parent / "site" / "data" / "recipes.json"

# canonical ingredient -> (category, keywords). Longer keywords are tried first.
CATALOG = {
    # proteins
    "chicken": ("meat", ["chicken thigh", "chicken breast", "whole chicken", "chicken"]),
    "ground beef": ("meat", ["ground beef", "beef"]),
    "turkey": ("meat", ["ground turkey", "turkey"]),
    "lamb": ("meat", ["lamb"]),
    "pork": ("meat", ["pork"]),
    "sausage": ("meat", ["chorizo", "sausage"]),
    "bacon": ("meat", ["pancetta", "bacon"]),
    "salmon": ("seafood", ["salmon"]),
    "shrimp": ("seafood", ["shrimp", "prawn"]),
    "white fish": ("seafood", ["cod", "halibut", "white fish", "fish fillet"]),
    "crab": ("seafood", ["crab"]),
    "scallops": ("seafood", ["scallop"]),
    "herring": ("seafood", ["herring", "sardine", "anchov"]),
    "tuna": ("seafood", ["tuna"]),
    "tofu": ("protein", ["silken tofu", "tofu"]),
    "tempeh": ("protein", ["tempeh"]),
    "eggs": ("dairy", ["egg white", "egg yolk", "eggs", "egg"]),
    # dairy
    "greek yogurt": ("dairy", ["greek yoghurt", "yoghurt", "greek yogurt", "yogurt", "labneh", "labne", "skyr"]),
    "cottage cheese": ("dairy", ["cottage cheese"]),
    "ricotta": ("dairy", ["ricotta"]),
    "feta": ("dairy", ["feta"]),
    "halloumi": ("dairy", ["haloumi", "halloumi"]),
    "parmesan": ("dairy", ["parmigiano", "parmesan", "pecorino"]),
    "mozzarella": ("dairy", ["mozzarella", "burrata"]),
    "cheddar": ("dairy", ["cheddar"]),
    "goat cheese": ("dairy", ["goat’s cheese", "goat's cheese", "goat cheese", "chèvre"]),
    "cream cheese": ("dairy", ["cream cheese", "mascarpone"]),
    "butter": ("dairy", ["butter"]),
    "heavy cream": ("dairy", ["heavy cream", "whipping cream", "double cream", "crème fraîche", "creme fraiche", "sour cream"]),
    "milk": ("dairy", ["buttermilk", "whole milk", "milk"]),
    "plant milk": ("dairy", ["almond milk", "oat milk", "soy milk"]),
    # legumes & grains
    "lentils": ("pantry", ["red lentil", "black lentil", "green lentil", "beluga", "lentil", "masoor", "dal"]),
    "chickpeas": ("pantry", ["chickpea", "garbanzo"]),
    "white beans": ("pantry", ["cannellini", "white bean", "butter bean", "navy bean"]),
    "black beans": ("pantry", ["black bean"]),
    "edamame": ("frozen", ["edamame"]),
    "rice": ("pantry", ["basmati", "jasmine rice", "brown rice", "arborio", "rice"]),
    "quinoa": ("pantry", ["quinoa"]),
    "farro": ("pantry", ["farro", "barley", "freekeh", "bulgur"]),
    "oats": ("pantry", ["rolled oats", "oats", "oatmeal"]),
    "pasta": ("pantry", ["orzo", "rigatoni", "spaghetti", "linguine", "fettuccine", "lasagna", "pasta", "gnocchi"]),
    "noodles": ("pantry", ["soba", "udon", "rice noodle", "noodle"]),
    "bread": ("bakery", ["sourdough", "baguette", "pita", "tortilla", "bread", "bun"]),
    "flour": ("pantry", ["all-purpose flour", "bread flour", "almond flour", "flour"]),
    "sugar": ("pantry", ["brown sugar", "powdered sugar", "granulated sugar", "sugar"]),
    "chocolate": ("pantry", ["chocolate chip", "chocolate", "cocoa"]),
    "nuts": ("pantry", ["walnut", "almond", "pistachio", "hazelnut", "pecan", "cashew", "peanut", "pine nut"]),
    "seeds": ("pantry", ["sesame", "chia", "flax", "pumpkin seed", "pepita", "sunflower seed", "hemp"]),
    "protein powder": ("pantry", ["protein powder"]),
    "nut butter": ("pantry", ["peanut butter", "almond butter", "tahini"]),
    # canned & condiments
    "canned tomatoes": ("pantry", ["crushed tomato", "whole peeled tomato", "whole tomatoes", "diced tomato", "tomato paste", "passata", "canned tomato"]),
    "coconut milk": ("pantry", ["coconut milk", "coconut cream"]),
    "stock": ("pantry", ["stock", "broth", "bouillon"]),
    "olive oil": ("basics", ["extra-virgin olive oil", "olive oil"]),
    "neutral oil": ("basics", ["avocado oil", "vegetable oil", "canola oil", "neutral oil", "sesame oil", "cooking spray", "oil"]),
    "vinegar": ("pantry", ["apple cider vinegar", "sherry vinegar", "wine vinegar", "rice vinegar", "cider vinegar", "balsamic", "vinegar"]),
    "soy sauce": ("pantry", ["soy sauce", "tamari", "fish sauce", "miso"]),
    "chile crisp": ("pantry", ["chile crisp", "chili crisp", "harissa", "gochujang", "sriracha", "chili paste", "curry paste"]),
    "mustard": ("pantry", ["dijon", "mustard"]),
    "mayonnaise": ("pantry", ["mayonnaise", "mayo"]),
    "honey": ("pantry", ["honey", "maple", "molasses", "condensed milk"]),
    "olives & capers": ("pantry", ["olive", "caper"]),
    "baking basics": ("basics", ["baking soda", "baking powder", "yeast", "vanilla", "cornstarch"]),
    "water": ("basics", ["water", "ice"]),
    "salt & pepper": ("basics", ["kosher salt", "sea salt", "black pepper", "salt", "pepper"]),
    "spices": ("spices", ["cumin", "coriander", "turmeric", "paprika", "cinnamon", "chili flake", "red pepper flake", "crushed red pepper", "sumac", "za'atar", "garam masala", "curry powder", "cardamom", "nutmeg", "clove", "oregano", "thyme", "bay leaf", "bay leaves", "fennel seed", "chili powder", "cayenne", "spice"]),
    # produce
    "onions": ("produce", ["red onion", "yellow onion", "onion", "shallot", "leek"]),
    "garlic": ("produce", ["garlic"]),
    "ginger": ("produce", ["ginger"]),
    "scallions": ("produce", ["scallion", "green onion", "chive"]),
    "fresh herbs": ("produce", ["cilantro", "parsley", "dill", "basil", "mint", "rosemary", "sage", "tarragon", "herbs"]),
    "lemons & limes": ("produce", ["lemon", "lime"]),
    "tomatoes": ("produce", ["cherry tomato", "tomato"]),
    "leafy greens": ("produce", ["spinach", "kale", "chard", "arugula", "lettuce", "greens", "cabbage", "bok choy", "broccolini", "escarole"]),
    "broccoli & cauliflower": ("produce", ["broccoli", "cauliflower"]),
    "squash": ("produce", ["butternut", "kabocha", "acorn", "squash", "pumpkin", "zucchini"]),
    "sweet potatoes": ("produce", ["sweet potato", "yam"]),
    "potatoes": ("produce", ["potato"]),
    "carrots": ("produce", ["carrot"]),
    "celery": ("produce", ["celery", "mirepoix", "fennel"]),
    "peppers": ("produce", ["bell pepper", "red pepper", "jalapeño", "jalapeno", "chillies", "chile", "chili"]),
    "beets": ("produce", ["beet"]),
    "green beans & asparagus": ("produce", ["green bean", "asparagus", "snap pea", "peas"]),
    "coffee & tea": ("pantry", ["coffee", "espresso", "matcha", "tea"]),
    "cucumber": ("produce", ["cucumber"]),
    "eggplant": ("produce", ["eggplant", "aubergine"]),
    "mushrooms": ("produce", ["porcini", "shiitake", "mushroom"]),
    "corn": ("produce", ["corn"]),
    "avocado": ("produce", ["avocado"]),
    "berries": ("produce", ["blueberr", "strawberr", "raspberr", "berries", "cherries"]),
    "apples & pears": ("produce", ["apple", "pear"]),
    "bananas": ("produce", ["banana"]),
    "citrus": ("produce", ["orange", "grapefruit"]),
    "stone fruit": ("produce", ["peach", "plum", "nectarine", "apricot", "date", "fig"]),
}

PROTEIN = {"chicken", "ground beef", "turkey", "lamb", "pork", "sausage", "salmon", "shrimp", "white fish",
           "crab", "scallops", "herring", "tuna", "tofu", "tempeh", "eggs", "greek yogurt", "cottage cheese",
           "lentils", "chickpeas", "white beans", "black beans", "edamame", "halloumi", "ricotta", "quinoa"}
FIBER = {"lentils", "chickpeas", "white beans", "black beans", "edamame", "quinoa", "farro", "oats", "leafy greens",
         "broccoli & cauliflower", "squash", "sweet potatoes", "carrots", "berries", "apples & pears", "seeds",
         "nuts", "eggplant", "mushrooms", "avocado", "celery", "corn"}
MEAT = {"chicken", "ground beef", "turkey", "lamb", "pork", "sausage", "bacon"}
SEAFOOD = {"salmon", "shrimp", "white fish", "crab", "scallops", "herring", "tuna"}
DAIRY = {"eggs", "greek yogurt", "cottage cheese", "ricotta", "feta", "halloumi", "parmesan", "mozzarella",
         "cheddar", "goat cheese", "cream cheese", "butter", "heavy cream", "milk"}
GLUTEN = {"pasta", "noodles", "bread", "flour", "farro"}

KEYWORDS = sorted(((kw, name) for name, (_, kws) in CATALOG.items() for kw in kws), key=lambda x: -len(x[0]))
# whole-word match, allowing plurals ("limes", "tomatoes"); stems like "blueberr" match as prefixes
KW_RE = {kw: re.compile(r"(?<![a-z])" + re.escape(kw) + ("" if kw.endswith(("rr", "ov")) else r"(?:e?s)?(?![a-z])"))
         for kw, _ in KEYWORDS}

DOMINANT = [("stock", "stock"), ("broth", "stock"), ("bouillon", "stock"), ("flour", "flour"),
            ("baking powder", "baking basics"), ("protein powder", "protein powder"), ("pb powder", "protein powder"),
            ("cocoa powder", "chocolate"), ("cacao powder", "chocolate"), ("gelatin", "baking basics"),
            ("powder", "spices"), ("seasoning", "spices")]

FRAC = {"¼": .25, "½": .5, "¾": .75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": .125, "⅜": .375, "⅝": .625, "⅞": .875}
UNITS = {
    "cup": "cup", "cups": "cup", "tablespoon": "tbsp", "tablespoons": "tbsp", "tbsp": "tbsp", "tbs": "tbsp",
    "teaspoon": "tsp", "teaspoons": "tsp", "tsp": "tsp", "pound": "lb", "pounds": "lb", "lb": "lb", "lbs": "lb",
    "ounce": "oz", "ounces": "oz", "oz": "oz", "g": "g", "grams": "g", "gram": "g", "kg": "kg", "ml": "ml",
    "l": "l", "liter": "l", "liters": "l", "quart": "qt", "quarts": "qt", "clove": "clove", "cloves": "clove",
    "can": "can", "cans": "can", "bunch": "bunch", "bunches": "bunch", "head": "head", "heads": "head",
    "package": "package", "packages": "package", "stalk": "stalk", "stalks": "stalk", "sprig": "sprig",
    "sprigs": "sprig", "slice": "slice", "slices": "slice", "stick": "stick", "sticks": "stick",
}
QTY_RE = re.compile(r"^\s*(\d+\s+\d+/\d+|\d+/\d+|\d+(?:\.\d+)?[¼½¾⅓⅔⅛⅜⅝⅞]?|[¼½¾⅓⅔⅛⅜⅝⅞])(?:\s*[-–]\s*[\d¼½¾⅓⅔⅛⅜⅝⅞./ ]+)?")


def to_num(tok):
    tok = tok.strip()
    if " " in tok:
        a, b = tok.split(None, 1)
        return to_num(a) + to_num(b)
    if "/" in tok:
        n, d = tok.split("/")
        return float(n) / float(d)
    if tok and tok[-1] in FRAC:
        return (float(tok[:-1]) if tok[:-1] else 0) + FRAC[tok[-1]]
    return float(tok)


def parse_line(line):
    text = line.strip()
    low = text.lower()
    name = None
    # earliest match in the line wins (the first-named ingredient, not its "or ..." alternative);
    # among matches at the same spot the longest keyword wins
    head = re.sub(r"\([^)]*\)", " ", low)
    best = None
    for kw, canon in KEYWORDS:
        m = KW_RE[kw].search(head)
        if m and (best is None or m.start() < best[0] or (m.start() == best[0] and len(kw) > best[1])):
            best = (m.start(), len(kw), canon)
    if best:
        name = best[2]
    # some words decide the item wherever they sit: "chicken stock" is stock, "garlic powder" is a spice
    for word, canon in DOMINANT:
        if re.search(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", head):
            name = canon
            break
    qty = unit = None
    m = QTY_RE.match(text)
    if m:
        try:
            qty = round(to_num(m.group(1)), 3)
        except (ValueError, ZeroDivisionError):
            qty = None
        rest = text[m.end():].strip()
        rest = re.sub(r"^\([^)]*\)\s*", "", rest)  # "(14-ounce) can"
        w = re.match(r"([A-Za-z]+)\b", rest)
        if w and w.group(1).lower() in UNITS:
            unit = UNITS[w.group(1).lower()]
        elif qty is not None:
            # "4 garlic cloves", "2 garlic heads": the count unit comes after the name
            w2 = re.search(r"(?<![a-z])(cloves?|cans?|bunch(?:es)?|heads?|stalks?|sprigs?)(?![a-z])", low)
            if w2:
                unit = UNITS[w2.group(1)]
    if name is None:
        clean = re.sub(QTY_RE, "", text)
        clean = re.sub(r"^\s*(?:" + "|".join(UNITS) + r")\b\.?\s*", "", clean, flags=re.I)
        clean = re.sub(r"\([^)]*\)", "", clean).split(",")[0].strip().lower()
        name = clean[:40] or low[:40]
        cat = "other"
    else:
        cat = CATALOG[name][0]
    return {"text": text, "item": name, "category": cat, "qty": qty, "unit": unit}


# ingredient keyword -> produce name used by site/data/seasonality.json and the EWG lists in app.js
PRODUCE_KEYS = [
    ("butternut|kabocha|acorn squash|winter squash|delicata|pumpkin", "winter squash"),
    ("zucchini|summer squash|yellow squash", "summer squash"),
    ("sweet potato|yam", "sweet potatoes"), ("potato", "potatoes"),
    ("tomato(?:es)?(?! paste)", "tomatoes"),
    ("brussels sprout", "brussels sprouts"), ("broccolini|broccoli", "broccoli"), ("cauliflower", "cauliflower"),
    ("bok choy", "bok choy"), ("cabbage", "cabbage"), ("collard", "collard greens"), ("swiss chard|chard", "swiss chard"),
    ("spinach", "spinach"), ("kale", "kale"), ("arugula", "arugula"), ("lettuce|romaine|little gem", "lettuce"),
    ("radicchio", "radicchio"), ("escarole|endive|chicory", "chicory"), ("greens", "leafy greens"),
    ("shallot", "shallots"), ("leek", "leeks"), ("scallion|green onion", "scallions"), ("onion", "onions"),
    ("garlic(?! powder)", "garlic"), ("carrot", "carrots"), ("celery", "celery"), ("fennel bulb|fennel(?! seed)", "fennel"),
    ("beet", "beets"), ("radish", "radishes"), ("turnip", "turnips"), ("parsnip", "parsnips"),
    ("jalape", "jalapeños"), ("bell pepper|red pepper(?! flake)|peppers", "peppers"),
    ("cucumber", "cucumbers"), ("eggplant", "eggplant"), ("mushroom|shiitake|porcini", "mushrooms"),
    ("corn(?!meal|starch| syrup)", "corn"), ("avocado(?! oil)", "avocado"), ("asparagus", "asparagus"),
    ("green bean", "green beans"), ("fava", "fava beans"), ("snap pea|peas", "peas"), ("artichoke", "artichokes"),
    ("strawberr", "strawberries"), ("blueberr", "blueberries"), ("raspberr", "raspberries"), ("blackberr", "blackberries"),
    ("cherries|cherry(?! tomato)", "cherries"), ("apple(?! cider)", "apples"), ("pear", "pears"),
    ("lemon", "lemons"), ("lime", "limes"), ("grapefruit", "grapefruit"), ("mandarin|clementine|satsuma", "mandarins"),
    ("orange(?! blossom)", "oranges"), ("peach", "peaches"), ("plum", "plums"), ("nectarine", "nectarines"),
    ("apricot", "apricots"), ("fig", "figs"), ("grape(?!fruit)", "grapes"), ("pomegranate", "pomegranates"),
    ("persimmon", "persimmons"), ("banana", "bananas"), ("pineapple", "pineapple"), ("mango", "mangoes"), ("kiwi", "kiwi"),
    ("ginger", "ginger"),
    ("cilantro|parsley|dill|basil|mint|rosemary|sage|tarragon|thyme sprig|fresh thyme|chive|herbs", "fresh herbs"),
]
PRODUCE_RE = [(re.compile(r"(?<![a-z])(?:" + rx + ")"), name) for rx, name in PRODUCE_KEYS]
SHELF_STABLE = re.compile(r"\b(canned|can of|cans|dried|frozen|jarred|paste|powder|ground|bottled)\b")


def produce_name(text, category):
    """Name of the fresh fruit or vegetable on this line, or None (canned, dried and non-produce lines)."""
    if category not in ("produce", "other"):
        return None
    low = text.lower()
    if SHELF_STABLE.search(low):
        return None
    for rx, name in PRODUCE_RE:
        if rx.search(low):
            return name
    return None


def servings(yield_text):
    m = re.search(r"(\d+)", yield_text or "")
    if m and not re.search(r"cookie|scone|muffin|pie|cake|loaf|tart|disc|cup|ml|bar", yield_text, re.I):
        n = int(m.group(1))
        if 1 <= n <= 16:
            return n
    return 4


def tags_for(recipe, items):
    names = {i["item"] for i in items}
    title = recipe["title"].lower()
    t = set()
    p = len(names & PROTEIN)
    f = len(names & FIBER)
    if p >= 1 and recipe["course"] not in ("Dessert", "Baking"):
        t.add("high-protein")
    if f >= 2 or names & {"lentils", "chickpeas", "white beans", "black beans", "oats"}:
        t.add("high-fiber")
    if not names & MEAT and not names & SEAFOOD:
        t.add("vegetarian")
        if not names & DAIRY and "honey" not in names:
            t.add("vegan")
    if not names & MEAT:
        t.add("pescatarian")
    if not names & DAIRY - {"eggs"}:
        t.add("dairy-free")
    if not names & GLUTEN:
        t.add("gluten-free")
    if re.search(r"soup|stew|chili|curry|dal|kichidi|khichdi|braise|lasagna|meatball|bake|casserole|ragu|bolognese|congee|beans|lentils", title):
        t.add("batch-friendly")
    fmt = []
    for label, rx in [("soup", r"soup|stew|broth|chili|dal|kichidi|congee"), ("salad", r"salad|slaw"),
                      ("pasta", r"pasta|orzo|noodle|soba|lasagna|spaghetti|rigatoni|gnocchi"),
                      ("bowl", r"bowl|rice|grain|curry|kichidi|lentils with|tofu"),
                      ("roast", r"roast|sheet|bake|baked|pan-|chops|thighs|meatball")]:
        if re.search(rx, title):
            fmt.append(label)
    flavor = []
    blob = title + " " + " ".join(i["text"].lower() for i in items)
    for label, rx in [("bright", r"lemon|lime|herb|dill|cilantro|mint|vinegar|sumac|pickle"),
                      ("warm-spice", r"cumin|turmeric|curry|garam|cinnamon|cardamom|harissa|paprika"),
                      ("comfort", r"cream|cheese|butter|parmesan|potato|lasagna|ricotta"),
                      ("bold-global", r"chile crisp|gochujang|miso|soy|fish sauce|chorizo|coconut|ginger|sesame")]:
        if re.search(rx, blob):
            flavor.append(label)
    return sorted(t), fmt, flavor, p, f


def main():
    if len(sys.argv) > 1:
        html = Path(sys.argv[1]).read_text()
    else:
        with urllib.request.urlopen(SOURCE_URL, timeout=60) as resp:
            html = resp.read().decode("utf-8")
    start = html.index("const BASE=") + len("const BASE=")
    base, _ = json.JSONDecoder().raw_decode(html[start:])
    out = []
    for r in base:
        lines = [i for g in r.get("ingredients", []) for i in g.get("items", []) if i.strip()]
        if not lines:
            continue
        items = [parse_line(l) for l in lines]
        for it in items:
            it["produce"] = produce_name(it["text"], it["category"])
            if re.search(r"\(page \d+\)|\bquantity of\b|\bpages? \d+", it["text"], re.I):
                it["category"] = "subrecipe"  # made from another recipe in the book, not bought
        tags, fmt, flavor, p, f = tags_for(r, items)
        out.append({
            "id": r["id"][:16],
            "title": r["title"],
            "course": r.get("course") or "Other",
            "time": r.get("time"),
            "timeEstimated": bool(r.get("estimated")),
            "yield": r.get("yieldText") or "",
            "servings": servings(r.get("yieldText")),
            "url": r.get("url") or "",
            "tags": tags, "format": fmt, "flavor": flavor,
            "proteinScore": p, "fiberScore": f,
            "ingredients": items,
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"source": SOURCE_URL, "count": len(out), "recipes": out}, ensure_ascii=False))
    print(f"wrote {len(out)} recipes to {OUT}")


if __name__ == "__main__":
    main()
