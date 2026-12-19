import type { Dish } from "./types";
import type { materialIconPaths } from "./material-icon-paths";
export type MaterialIconName = keyof typeof materialIconPaths;
// Match the dish name before tags and description so incidental ingredients
// do not override the dish itself (for example, coffee cake or chicken soup).
const rules: readonly [RegExp, MaterialIconName][] = [
  [
    /\b(ice cream|icecream|gelato|sorbet|sherbet|popsicles?|frozen (yogu?rt|custard))\b/,
    "icecream",
  ],
  [
    /\b(cakes?|cheesecakes?|cupcakes?|brownies?|cookies?|biscuits?|pies?|tarts?|tiramisu|mousse|puddings?|desserts?|sweets?|candy|fudge|flan|macarons?|baklava|cobbler|crumble)\b/,
    "cake",
  ],
  [
    /\b(coffee|espresso|latte|cappuccino|americano|mocha|macchiato|cold brew|affogato)\b/,
    "coffee",
  ],
  [/\b(tea|chai|matcha|boba|hot chocolate|cocoa)\b/, "local_cafe"],
  [
    /\b(cocktails?|mocktails?|margaritas?|mojitos?|martinis?|sangria|wine|beer|spritz|daiquiri|negroni|old fashioned)\b/,
    "local_bar",
  ],
  [
    /\b(smoothies?|milkshakes?|shakes?|juices?|lemonade|limeade|punch|soda|drinks?|beverages?|kombucha|lassi|horchata)\b/,
    "local_drink",
  ],
  [
    /\b(bread|sourdough|baguettes?|focaccia|brioche|bagels?|croissants?|pastr(y|ies)|muffins?|scones?|rolls?|buns?|pretzels?|naan|pita|doughnuts?|donuts?)\b/,
    "bakery_dining",
  ],
  [
    /\b(pancakes?|waffles?|breakfast|brunch|french toast|oatmeal|porridge|granola|cereal|crepes?)\b/,
    "breakfast_dining",
  ],
  [/\b(eggs?|omelettes?|omelets?|frittatas?|shakshuka|quiche)\b/, "egg_alt"],
  [/\b(pizza|calzone|flatbread)\b/, "local_pizza"],
  [
    /\b(burgers?|sandwich(es)?|panini|toasties?|sliders?|tacos?|burritos?|quesadillas?|wraps?|hot dogs?)\b/,
    "lunch_dining",
  ],
  [
    /\b(ramen|pho|udon|soba|noodles?|laksa|pad thai|lo mein|chow mein)\b/,
    "ramen_dining",
  ],
  [
    /\b(soups?|stews?|chowder|bisque|broth|chili|chilli|congee|curry|curries|dal|dahl|lentils?)\b/,
    "soup_kitchen",
  ],
  [
    /\b(rice|risotto|biryani|pilaf|paella|bibimbap|poke|grain bowls?|quinoa|couscous)\b/,
    "rice_bowl",
  ],
  [
    /\b(fish|salmon|tuna|cod|trout|tilapia|shrimp|prawns?|seafood|sushi|sashimi|scallops?|lobster|crab|clams?|mussels?)\b/,
    "set_meal",
  ],
  [
    /\b(pasta|spaghetti|lasagn[ae]|fettuccine|linguine|penne|rigatoni|ravioli|gnocchi|macaroni|carbonara|bolognese|alfredo)\b/,
    "dinner_dining",
  ],
  [
    /\b(chicken|beef|pork|lamb|turkey|steaks?|ribs?|kebabs?|kabobs?|skewers?|barbecue|bbq|meatballs?|meatloaf|sausages?|brisket|roast)\b/,
    "kebab_dining",
  ],
  [
    /\b(salads?|vegetables?|veggie|greens|tofu|broccoli|cauliflower|spinach|cabbage|zucchini|aubergine|eggplant|asparagus|vegetarian|vegan)\b/,
    "spa",
  ],
];
export function recipeIcon(
  dish: Pick<Dish, "name" | "description" | "best">,
): MaterialIconName {
  for (const source of [
    dish.name,
    (dish.best?.tags || []).join(" "),
    dish.description,
  ]) {
    const text = source
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[-_]/g, " ");
    for (const [pattern, icon] of rules) if (pattern.test(text)) return icon;
  }
  return "restaurant";
}
