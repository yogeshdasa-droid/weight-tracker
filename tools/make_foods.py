# Builds foods.json from the USDA FoodData Central "SR Legacy" CSV download (public domain).
# Usage: python tools/make_foods.py <unzipped SR Legacy CSV folder> foods.json
import csv, json, re, sys, collections
src, out = sys.argv[1], sys.argv[2]
rd = lambda f: csv.DictReader(open(f"{src}/{f}", encoding="utf-8"))
CATS = {"1":"Dairy & eggs","2":"Spices & herbs","4":"Oils & fats","8":"Breakfast cereals","9":"Fruits",
        "11":"Vegetables","12":"Nuts & seeds","16":"Legumes & soy","20":"Grains & pasta",
        "6":"Soups & sauces","14":"Drinks","28":"Drinks","18":"Bread & bakery","19":"Sweets","23":"Snacks",
        "21":"Meals & fast food","22":"Meals & fast food","25":"Meals & fast food"}
NONVEG = re.compile(r"\b(beef|pork|chicken|turkey|fish|ham|bacon|lard|tallow|gelatin|anchov\w*|shrimp|lamb|veal|meat|sardine|tuna|salmon|cod|herring|menhaden|whale|seal|beluga|walrus|oil, fish|caviar|crab|clam|oyster|mutton|duck|goose|suet|rennet|cod liver)\b", re.I)
NONVEG2 = re.compile(r"\b(\w*burgers?|hamburger|cheeseburger|frankfurters?|hot ?dogs?|sausages?|pepperoni|salami|bologna|pastrami|corned|cold cuts?|gyro|kebabs?|meatballs?|carne|pollo|chorizo|carnitas|barbacoa|chicharr\w*|gravy|broth|bouillon|consomme|stock|chowder|nuggets?|steak|ribs?|wings?|tenders|fillet|filet|taco|tacos|burrito with \w*|enchilada|chimichanga|quesadilla, with chicken|sub(marine)? sandwich|club sandwich|roast|jerky|liver|giblets?|marshmallows?|gummy|gumdrops|jell-o|jello|gelatin\w*|worcestershire|oyster sauce|fish sauce|caesar|pemmican|scrapple|haggis|pate|lox|egg roll|wonton|dumpling|potstickers?|pizza, (meat|pepperoni|sausage|supreme)|lasagna, with meat|spaghetti, with meat|chili con carne|chili, with|clams?|lobster|scallops?|mollusks?|squid|octopus|eel|roe|venison|bison|elk|deer|rabbit|goat|quail|pheasant|dove|squab|ostrich|emu|frog|turtle|snail|veal|lamb|mutton|pork|ham|bacon|beef|chicken|turkey|fish|tuna|salmon|shrimp|crab|anchov\w*|lard|suet|tallow)\b", re.I)
VEGOK = re.compile(r"\b(meatless|vegetarian|veggie|vegan|meat-free|plant-based|soy-based|garden burger|black bean burger)\b", re.I)
N = {"1008":"kcal","1003":"protein","1004":"fat","1258":"satfat","1005":"carbs","1079":"fiber","2000":"sugar",
     "1087":"calcium","1089":"iron","1090":"magnesium","1091":"phosphorus","1092":"potassium","1093":"sodium",
     "1095":"zinc","1103":"selenium","1106":"vitA","1162":"vitC","1114":"vitD","1109":"vitE","1185":"vitK",
     "1165":"thiamin","1166":"riboflavin","1167":"niacin","1175":"vitB6","1190":"folate","1178":"vitB12",
     "1404":"ala","1270":"ala_total",
     "1214":"lysine","1213":"leucine","1180":"choline","1098":"copper","1101":"manganese","1269":"omega6",
     "1253":"cholesterol","1057":"caffeine","1051":"water"}
foods = {}
for r in rd("food.csv"):
    c = r["food_category_id"]
    d = r["description"]
    if c in CATS and (VEGOK.search(d) or not (NONVEG.search(d) or (c not in ("1","2","4","8","9","11","12","16","20") and NONVEG2.search(d)) or re.search(r"caesar|chick-n|catfish|corn dogs|feast|big breakfast|big mac|pounder|mcmuffin|mcchicken|deluxe breakfast|snack wrap|the works|supreme|franks|pizza rolls|egg rolls, assorted|tripe|subway club|classic double|dave's|double stack|lasagna classico|grill, lasagne|hot and sour|shark|egg drop|ramen|APPLEBEE'S, chili|^chili|pork rinds|cracklings|lardo|bits, bacon", d, re.I))):
        foods[r["fdc_id"]] = {"id": int(r["fdc_id"]), "name": r["description"], "cat": CATS[c]}
for r in rd("food_nutrient.csv"):
    f = foods.get(r["fdc_id"])
    k = N.get(r["nutrient_id"])
    if f and k and r["amount"] != "":
        f[k] = float(r["amount"])
units = {r["id"]: r["name"] for r in rd("measure_unit.csv")}
best = {}
for r in rd("food_portion.csv"):
    if r["fdc_id"] in foods:
        s = int(r["seq_num"] or 99)
        if r["fdc_id"] not in best or s < best[r["fdc_id"]][0]: best[r["fdc_id"]] = (s, r)
for fid, (_, r) in best.items():
    unit = units.get(r["measure_unit_id"], "")
    unit = "" if unit == "undetermined" else unit
    amt = r["amount"].rstrip("0").rstrip(".") if "." in r["amount"] else r["amount"]
    label = " ".join(x for x in [amt, unit, r["modifier"] or r["portion_description"]] if x).strip()
    g = float(r["gram_weight"] or 0)
    if g: foods[fid]["portion"] = [label, round(g, 1)]
res = []
for f in foods.values():
    if "ala" not in f and "ala_total" in f: f["ala"] = f["ala_total"]
    f.pop("ala_total", None)
    if "kcal" not in f or "protein" not in f: continue
    for k, v in list(f.items()):
        if isinstance(v, float): f[k] = round(v, 3 if v < 1 else 1)
    res.append(f)
res.sort(key=lambda f: f["name"])
json.dump(res, open(out, "w", encoding="utf-8"), separators=(",", ":"))
print(len(res), "foods", collections.Counter(f["cat"] for f in res))
