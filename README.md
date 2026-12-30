# Weekly Grocery Planner

A static web app that plans a week of recipes from https://anitaetc.com/recipes and turns them into a shopping list split by store.

Flow: household size and cooking style → dietary needs → pick inspiring recipes → cooking-personality quiz → suggested recipes (keep/swap) → pantry checklist → store rules and free-form instructions → shopping list by store.

- `site/` is the whole app (HTML, CSS, JS). Answers are saved in the browser's localStorage only.
- `site/data/recipes.json` is built by `scripts/build_recipes.py`, which reads the recipe data embedded in the library page and keeps titles, times, yields and ingredients (no instructions or photos).
- Protein, fiber and diet tags are estimated from ingredient names.

## Run locally

    python3 scripts/build_recipes.py          # refresh recipes
    python3 -m http.server 8000 --bind 127.0.0.1 --directory site

## Deploy on Render

Push this folder to a GitHub repo, then in Render choose New → Blueprint and pick the repo. `render.yaml` creates a static site that refreshes the recipes on each deploy.
