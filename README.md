# Weekly Grocery Planner

A static web app that plans a week of recipes from https://anitaetc.com/recipes and turns them into a shopping list split by store.

Flow: household size and cooking style → dietary needs → "what's usually in your cart" → pick inspiring recipes → cooking-personality quiz → suggested recipes (keep/swap) → pantry checklist → store rules, farmers' market preferences and free-form instructions → shopping list by store.

The cart answers set how particular (0-2) and how price-minded (0-2) the shopper is, without asking directly. The app flexes on those: which tips show (organic vs conventional, frozen swaps, bulk buys), which upgrade ideas appear (for example pasture-raised eggs for someone who already buys pasture-raised milk), which market preferences start checked, and how recipes rank (in-season produce, cheap proteins).

Data sources:
- `site/data/seasonality.json`: California produce by month (Lighthearted Kitchen guides, built on the Foodwise/CUESA Bay Area charts and CDFA). Produce goes to the farmers' market only in season.
- EWG 2026 Dirty Dozen and Clean Fifteen lists, in `site/app.js`.
- SF farmers' markets, days and hours: Edible San Francisco guide (July 2025), in `site/app.js`.

- `site/` is the whole app (HTML, CSS, JS). Answers are saved in the browser's localStorage only.
- `site/data/recipes.json` is built by `scripts/build_recipes.py`, which reads the recipe data embedded in the library page and keeps titles, times, yields and ingredients (no instructions or photos).
- Protein, fiber and diet tags are estimated from ingredient names.

## Run locally

    python3 scripts/build_recipes.py          # refresh recipes
    python3 -m http.server 8000 --bind 127.0.0.1 --directory site

## Deploy on Render

Push this folder to a GitHub repo, then in Render choose New → Blueprint and pick the repo. `render.yaml` creates a static site that refreshes the recipes on each deploy.
