# Story Authoring Guide (`Story_README.md`)

Welcome to the **Lantern Press CYOA Engine**—a SugarCube-inspired Choose Your Own Adventure framework with Light, Sepia, and Dark reading modes, inline and banner imagery, history rollback, save slots, and scene-driven variables.

---

## 1. Where to Save Your Files

The engine automatically discovers every scene and image placed in the designated folders—no manual routing edits are required.

```text
├── public/
│   └── stories/
│       └── images/               <-- Save scene image files (.jpg, .png, .webp, .svg) here
├── src/
│   └── stories/
│       ├── story.config.json     <-- Story title, starting scene ID, initial variables, sidebar stats
│       ├── mediaRegistry.ts      <-- Optional short-name aliases for bundled src/assets/images
│       └── scenes/
│           ├── courtyard.json    <-- Save each scene as its own .json file here
│           ├── foyer.json
│           └── ...
```

### Saving Scenes
- Save every scene as a `.json` file inside **`src/stories/scenes/`** (for example: `src/stories/scenes/library_wing.json`).
- Every file in `src/stories/scenes/*.json` is loaded automatically via Vite glob imports.
- Make sure each scene's `"id"` field is **unique** (using lowercase snake_case like `"library_wing"` is recommended, and matching the filename keeps things organized).

### Saving Images
- **Easiest method:** Drop your image files into **`public/stories/images/`** (e.g., `public/stories/images/lantern_hall.jpg`), then reference them in any scene using the web path:
  ```json
  "/stories/images/lantern_hall.jpg"
  ```
- **Bundled asset method:** If you store images in `src/assets/images/`, import them in `src/stories/mediaRegistry.ts` and register a short key (e.g., `"courtyard"`).

---

## 2. Story Configuration (`src/stories/story.config.json`)

This file controls the title shown in the sidebar, which scene loads first, the starting variable values, and which variables appear in the sidebar's **Journal & State** panel.

```json
{
  "title": "The Clocktower Archive",
  "subtitle": "An interactive mystery in three chimes",
  "author": "Lantern Press",
  "startSceneId": "courtyard",
  "initialVariables": {
    "composure": 4,
    "notes": 0,
    "lanternLit": false,
    "clues": []
  },
  "trackedStats": [
    { "key": "composure", "label": "Composure", "format": "meter", "max": 6 },
    { "key": "notes", "label": "Field Notes", "format": "number" },
    { "key": "lanternLit", "label": "Brass Lantern", "format": "boolean" },
    { "key": "clues", "label": "Collected Clues", "format": "list" }
  ]
}
```

### Supported `trackedStats` Formats
- `"number"` — Displays a numeric value (e.g. `3`).
- `"currency"` — Displays a formatted dollar amount (e.g. `$300`).
- `"text"` — Displays a string value.
- `"boolean"` — Displays `Yes` or `No`.
- `"list"` — Displays an array of strings as a clean bulleted list.
- `"meter"` — Displays a progress bar paired with `value / max`.

> **Note:** You do **not** have to pre-declare every variable in `initialVariables`. Scenes can create brand-new variables on the fly at any time.

---

## 3. Scene File Structure (`src/stories/scenes/<id>.json`)

Every scene JSON file follows this structure:

```json
{
  "id": "library_wing",
  "title": "The East Reading Room",
  "chapter": "Act I · Upper Gallery",
  "heroImage": {
    "src": "/stories/images/reading_room.jpg",
    "alt": "Tall oak bookshelves bathed in afternoon light.",
    "caption": "The East Reading Room, undisturbed since Tuesday.",
    "aspect": "16:9"
  },
  "onFirstVisit": [
    "$discoveredLibrary = true",
    "$notes += 1"
  ],
  "onEnter": [],
  "blocks": [
    {
      "type": "text",
      "content": "Dust motes drift over a green-baize reading table.\n\n<<if $lanternLit>>Your lantern warms the brass nameplate.<<else>>The inscriptions are faint in the gloom.<</if>>"
    },
    {
      "type": "image",
      "src": "/stories/images/ledger.jpg",
      "alt": "An open leather-bound ledger.",
      "caption": "Figure III — The night watchman's ledger.",
      "layout": "float-right",
      "aspect": "4:3"
    },
    {
      "type": "note",
      "title": "Margin Annotation",
      "content": "Entries stop abruptly at **11:55 PM**."
    },
    {
      "type": "divider",
      "label": "Decisions"
    }
  ],
  "choices": [
    {
      "label": "Take the brass bookmark",
      "condition": "!$hasBookmark",
      "whenFailed": "hide",
      "effects": [
        "$hasBookmark = true",
        "$clues.push(\"Brass Bookmark\")"
      ],
      "target": "library_wing"
    },
    {
      "label": "Return to the foyer",
      "target": "foyer"
    }
  ]
}
```

### Scene Fields Reference
| Field | Required | Description |
| :--- | :---: | :--- |
| `id` | Yes | Unique identifier used by `startSceneId` and choice `target` links. |
| `title` | Yes | Passage heading rendered in the display serif font. Supports `{{var}}`. |
| `chapter` | No | Subtle kicker label above the title (e.g., `"Act I · Entrance"`). |
| `heroImage` | No | Full-width banner image rendered beneath the passage title. |
| `onFirstVisit` | No | Variable operations executed **only** the first time the player enters this scene. |
| `onEnter` | No | Variable operations executed **every** time the player enters this scene. |
| `blocks` | Yes | Ordered array of `text`, `image`, `note`, `divider`, and `input` blocks. |
| `choices` | Yes | Array of player choice buttons (leave `[]` if `isEnding: true`). |
| `isEnding` | No | Set to `true` to show the Story Conclusion panel with **Play Again** and **Step Back**. |
| `endingTitle` | No | Custom heading for the Story Conclusion panel. |

---

## 4. Inserting Images in Scenes

There are **three** ways to insert images into a scene:

### A. Hero Banner (`heroImage`)
Appears directly below the scene title:
```json
"heroImage": {
  "src": "/stories/images/courtyard.jpg",
  "alt": "Description for screen readers and fallback",
  "caption": "Optional caption below the image",
  "aspect": "16:9"
}
```
Supported `aspect` values: `"16:9"`, `"4:3"`, `"1:1"`, or `"auto"`.

### B. Dedicated Image Block (`{ "type": "image", ... }`)
Insert anywhere inside `blocks`:
```json
{
  "type": "image",
  "src": "/stories/images/orrery.jpg",
  "alt": "An antique brass orrery on an oak workbench.",
  "caption": "Optional caption",
  "layout": "center",
  "aspect": "4:3"
}
```
Supported `layout` values:
- `"full"` — Spans the full width of the reading column.
- `"center"` — Centered medium showcase (`max-w-xl`).
- `"float-left"` — Floats left of subsequent text blocks on desktop, stacks on mobile.
- `"float-right"` — Floats right of subsequent text blocks on desktop, stacks on mobile.

### C. Inline Markdown Image (inside a `"text"` block)
Place on its own paragraph inside any `text` block:
```text
![A brass key resting on velvet](/stories/images/key.jpg "The Vault Key")
```

> Readers can click the expand icon on any image to open a full-screen lightbox view.

---

## 5. Character Speech & Portraits

Use a **`speech`** block when a character talks. The engine shows their portrait (if available) and name beside the line.

```json
{
  "type": "speech",
  "speaker": "ryan",
  "content": "There she is. On time. Try to keep up."
}
```

### Fields
| Field | Required | Description |
| :--- | :---: | :--- |
| `type` | Yes | Must be `"speech"` |
| `speaker` | Yes | Character id from `src/stories/characters.ts` |
| `content` | Yes | What they say. Supports the same interpolation and `<<if>>` as text blocks. |
| `name` | No | Override the displayed name (supports `{{var}}`) |
| `condition` | No | Same condition rules as other blocks |

### Registered character ids
| Id | Who | Portrait |
| :--- | :--- | :--- |
| `ryan` | Ryan Ellison | Yes |
| `player` | The PC (auto-switches male → chosen body preset after transformation) | Yes |
| `voss` | Dr. Voss | Pending |
| `receptionist` | Lobby receptionist | Pending |
| `security` | TSA / airport security | Pending |
| `guard` | Building security guard | Pending |
| `ceo` | Elias Kade (first-class CEO) | Pending |
| `techbro1` / `techbro2` | Economy seat neighbors | Pending |
| `frontdesk` | Hotel front desk | Pending |
| `waiter` | Room service | Pending |
| `gate_agent` | Gate announcement voice | No portrait (initials fallback) |

### Player portrait switching
`speaker: "player"` resolves automatically:
- Before transformation completes → male portrait + original first name
- After Day 1 morning (`flags.fully_transformed`) → portrait matches `appearancePreset` (`company_blonde` / `ryan_pink` / `genetics`) and uses `femName` when set

### Adding a new portrait
1. Drop the image in `public/stories/images/portraits/<id>.png`
2. Add or update the entry in `src/stories/characters.ts` with `portrait: "/stories/images/portraits/<id>.png"`
3. Use `"speaker": "<id>"` in speech blocks

Narrative prose can stay in normal `text` blocks. Use `speech` for the actual spoken lines so the portrait appears.

---

## 6. Creating and Altering Variables

The engine tracks variables per timeline step—so clicking **Back** in the sidebar cleanly restores the exact variable state from before that choice.

### A. Shorthand SugarCube-Style Statements (Recommended)
Use inside `onEnter`, `onFirstVisit`, `effects`, or inline `<<set ...>>` tags:

| Action | Example |
| :--- | :--- |
| Create or overwrite text/boolean/number | `"$playerName = \"Clara\""`, `"$hasKey = true"`, `"$gold = 25"` |
| Add / subtract / multiply / divide / modulo | `"$gold += 10"`, `"$composure -= 1"`, `"$score *= 2"`, `"$half /= 2"`, `"$turn %= 3"` |
| Compute with math & functions | `"$total = ($base + $bonus) * 2"`, `"$hp = clamp($hp - 15, 0, 100)"` |
| Roll & store random values | `"$roll = roll(20)"`, `"$loot = either(\"Key\", \"Coin\", \"Note\")"` |
| Toggle a boolean | `"$lanternLit = !$lanternLit"` |
| Add an item to a list (avoids duplicates) | `"$clues.push(\"Meridian Motto\")"` |
| Remove an item from a list | `"$clues.remove(\"Rusty Key\")"` |
| Delete a variable | `"unset $tempFlag"` |
| Conditional statement inside `onEnter`/`effects` | `"<<if !$lanternLit>>$composure -= 2<</if>>"` |

### B. Structured JSON Operations
If you prefer pure JSON objects instead of expression strings:
```json
"effects": [
  { "var": "gold", "op": "add", "value": 15 },
  { "var": "hasKey", "op": "set", "value": true },
  { "var": "clues", "op": "push", "value": "Cipher Note" },
  { "var": "lanternLit", "op": "toggle" },
  { "var": "tempWarning", "op": "unset", "condition": "$composure >= 3" }
]
```
Supported `op` values: `"set"`, `"add"`, `"sub"`, `"mul"`, `"toggle"`, `"push"`, `"remove"`, `"unset"`.

### C. Inline Directives & Interpolation Inside Prose
Inside `"text"` and `"note"` blocks, you can display variables and branch prose dynamically:

- **Print a variable:** `{{gold}}`, `{{clues.length}}`, or `{{clues.join(", ")}}`
- **Mutate inline on scene entry:** `<<set $seenNote = true>>`
- **Conditional prose:** Both `<</if>>` / `<<endif>>` and `<<elseif ...>>` / `<<elif ...>>` are supported:
  ```text
  <<if $gold >= 20>>
  You slide a heavy gold coin across the counter.
  <<elseif $gold > 0>>
  You count out the last of your copper change.
  <<else>>
  Your pockets are completely empty.
  <</if>>
  ```
- **Visit count check:** `$visits.courtyard > 1` or `visits("courtyard") > 1` (automatically tracked for every scene ID).

### D. Conditional Blocks and Choices
Every block (`text`, `image`, `note`, `divider`, `input`) and every `choice` accepts an optional `"condition"`:

```json
{
  "label": "Unlock the iron vault",
  "condition": "$hasVaultKey && ($composure + $bonus) >= 4",
  "whenFailed": "disable",
  "lockedReason": "Requires the Vault Key and at least 4 total Composure.",
  "target": "vault_interior"
}
```
- `"whenFailed": "hide"` (default) — Hides the choice unless the condition is true.
- `"whenFailed": "disable"` — Shows the choice in a locked state with your `lockedReason` hint.
- **Comparison & logical operators:**
  - Symbols: `==`, `!=`, `>`, `>=`, `<`, `<=`, `&&`, `||`, `!`
  - SugarCube keywords: `eq` / `is`, `neq` / `isnot`, `gt`, `gte`, `lt`, `lte`, `and`, `or`, `not`
  - List/string checks: `includes`, `contains`, `excludes`
  - Grouping & functions: parentheses `(...)`, `.length`, and `visits('scene_id')`

### E. Math in Conditionals, Assignments & Text
You can perform arithmetic directly inside `<<if ...>>`, JSON `"condition"` fields, `onEnter` / `onFirstVisit` / `effects` / `<<set ...>>`, and `{{...}}` text interpolation:

- **Arithmetic operators:** `+` (addition or string concatenation), `-` (subtraction / negative numbers), `*` (multiplication), `/` (division), `%` (modulo / remainder), and parentheses `(...)` for precedence.
- **Math functions:**
  - `round(n)`, `floor(n)`, `ceil(n)`, `abs(n)`
  - `min(a, b, ...)`, `max(a, b, ...)`
  - `clamp(value, min, max)` — keeps `value` within `[min, max]`

**Examples:**
```text
<<if ($iq + $bonus) * 2 >= 240>>
Your deductions outpace the room.
<</if>>

<<if $turn % 3 eq 0>>Every third hour, the clocktower chimes.<</if>>

<<set $damage = max(1, $attack - floor($armor / 2))>>
Remaining health: {{clamp($hp - $damage, 0, 100)}} / 100
```

### F. Randomness Functions
Use built-in randomness helpers anywhere you can write an expression (`<<if ...>>`, JSON `"condition"`, `onEnter`, `onFirstVisit`, `effects`, `<<set ...>>`, or `{{...}}`):

| Function | Returns | Example |
| :--- | :--- | :--- |
| `random()` | Decimal from `0` (inclusive) to `1` (exclusive) | `random() < 0.25` |
| `random(max)` | Whole integer from `0` to `max` (inclusive) | `"$bonus = random(5)"` |
| `random(min, max)` | Whole integer from `min` to `max` (inclusive) | `"$iq = random(95, 130)"` |
| `randomFloat(min, max)` | Decimal between `min` and `max` | `"$drift = round(randomFloat(1, 3) * 10)"` |
| `chance(percent)` | `true` `percent`% of the time (`0–100`) | `"<<if chance(35)>>You spot a glint.<</if>>"` |
| `either(a, b, ...)` | One randomly chosen item (also accepts an array) | `"$mood = either(\"calm\", \"tense\", \"eager\")"` |
| `roll(sides)` | Single die roll from `1` to `sides` (default `6`) | `"<<if roll(20) + $dex >= 15>>Success!<</if>>"` |
| `dice(count, sides)` | Sum of rolling `count` dice with `sides` faces | `"$damage = dice(2, 6) + 3"` |

> **Stability & History Behavior:**
> - Random rolls saved into variables via `onFirstVisit`, `onEnter`, `effects`, or `<<set ...>>` stay stored in the timeline frame—so stepping **Back** / **Forward** restores the exact rolled value.
> - Passage-level rolls inside `<<if ...>>`, `"condition"`, or `{{...}}` are deterministically seeded per scene visit, so toggling themes, changing font size, or typing into an input field will **not** re-roll or flicker the passage. Leaving and re-entering the scene produces a fresh roll.

---

## 7. Free Text Input Saved Into Variables

Add an `"input"` block anywhere inside a scene's `"blocks"` array to let players type text (a character name, cipher password, journal note, or custom response) directly into a story variable:

```json
{
  "type": "input",
  "var": "investigatorName",
  "label": "Sign your name in the Night Registry",
  "placeholder": "e.g., Alistair Finch",
  "defaultValue": "",
  "helpText": "Your name will appear in the final chronicle.",
  "multiline": false,
  "maxLength": 48,
  "required": true,
  "submitLabel": "Sign Ledger"
}
```

### Input Block Fields Reference
| Field | Required | Description |
| :--- | :---: | :--- |
| `type` | Yes | Must be `"input"`. |
| `var` | Yes | Variable name where the player's text is saved (leading `$` is optional). |
| `label` | Yes | Prompt displayed above the field. Supports `{{var}}` interpolation. |
| `placeholder` | No | Hint text inside the empty input. |
| `defaultValue` | No | Initial text assigned only if `var` is currently `undefined`. |
| `helpText` | No | Quiet helper caption displayed beneath the input. |
| `multiline` | No | Set to `true` for a multi-line textarea (ideal for letters or journal entries). |
| `maxLength` | No | Maximum character limit; displays a live character counter. |
| `required` | No | When `true`, submitting empty text shows an inline validation notice. |
| `submitLabel` | No | Renders a submit button with this label (otherwise saves live as the player types). |
| `effects` | No | Additional variable operations executed when the submit button is clicked. |
| `target` | No | Optional scene ID to navigate to automatically upon submitting. |
| `capitalize` | No | Auto-capitalizes word starts (defaults to `true` for single-line `*name*` inputs, `false` otherwise). |
| `condition` | No | Condition controlling whether this input block is shown. |

> **Tip:** Text typed into an `"input"` block is saved live to `var` on every keystroke, so players can either click the submit button or proceed directly via any choice below. Name inputs (`firstName`, `lastName`, `femName`, etc.) automatically capitalize words cleanly unless `"capitalize": false` is set. You can also gate a choice on a non-empty input using `"condition": "$investigatorName"`.

---

## 8. Text Formatting in Scenes

You can control text color, weight, italics, size, alignment, and font family inside any `"text"` or `"note"` block using **inline formatting tags** or a **block-level `"style"` object**.

### A. Inline Markdown & Headings
| Syntax | Result |
| :--- | :--- |
| `**bold text**` | **Bold** |
| `*italic text*` | *Italic* |
| `__underlined text__` | Underlined |
| `~~struck text~~` | ~~Strikethrough~~ |
| `` `monospace` `` | Inline code styling |
| `# Heading` / `## Subheading` / `### Small Heading` | Display serif headings on their own paragraph |

### B. Inline Color, Size & Style Tags
Wrap any phrase inside `[tag]...[/tag]`—tags can be nested together (for example, `[red]**Denied.**[/red]` or `[lg][blue]Chapter Two[/blue][/lg]`):

- **Theme-Aware Colors** (automatically adjust contrast across Light, Sepia, and Dark modes):
  - `[red]...[/red]` (also `[crimson]`), `[blue]...[/blue]`, `[green]...[/green]`
  - `[amber]...[/amber]` (also `[gold]`, `[yellow]`), `[purple]...[/purple]` (also `[violet]`), `[pink]...[/pink]` (also `[rose]`)
  - `[muted]...[/muted]` (also `[gray]`), `[accent]...[/accent]` (uses the current theme accent)
  - Custom colors: `[color=#e11d48]...[/color]` or `[color=rgb(220, 38, 38)]...[/color]`
- **Text Size Presets & Custom Sizes:**
  - Smaller: `[xs]...[/xs]` (`0.78em`), `[sm]...[/sm]` or `[small]...[/small]` (`0.875em`)
  - Larger: `[lg]...[/lg]` or `[large]...[/large]` (`1.2em`), `[xl]...[/xl]` or `[huge]...[/huge]` (`1.45em`), `[2xl]...[/2xl]` (`1.75em`)
  - Custom sizes: `[size=lg]...[/size]`, `[size=20px]...[/size]`, `[size=1.35em]...[/size]`
- **Font, Emphasis & Alignment Tags:**
  - `[b]...[/b]`, `[i]...[/i]`, `[u]...[/u]`, `[s]...[/s]`
  - `[mono]...[/mono]` (monospace), `[serif]...[/serif]` (display serif), `[highlight]...[/highlight]`
  - Paragraph alignment: `[center]...[/center]`, `[right]...[/right]`

### C. Combined `[style ...]` Tag
Apply multiple properties in one tag:
```text
[style color=red size=lg bold]ACCESS DENIED[/style]
[style color=#2563eb size=1.15em italic]System calibration complete.[/style]
```

### D. Block-Level `"style"` Object
Style an entire `"text"` or `"note"` block in JSON without wrapping every paragraph in tags:
```json
{
  "type": "text",
  "content": "Badge verification failed. Report to reception immediately.",
  "style": {
    "color": "red",
    "size": "lg",
    "align": "center",
    "bold": true,
    "italic": false,
    "underline": false,
    "font": "mono"
  }
}
```
Supported `"style"` fields:
- `color`: Any named color (`"red"`, `"blue"`, `"green"`, `"amber"`, `"purple"`, `"pink"`, `"muted"`, `"accent"`) or hex/rgb/hsl color.
- `size`: `"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`, `"2xl"`, or CSS size like `"22px"` / `"1.3em"`.
- `align`: `"left"`, `"center"`, or `"right"`.
- `bold`, `italic`, `underline`: `true` or `false`.
- `font`: `"sans"`, `"serif"`, or `"mono"`.

---

## 9. Journal & Active Quests

The sidebar includes a scrollable **Journal** panel that reminds players of active quests they have started. Each quest displays:
- **Title** — Short quest name shown as the entry heading.
- **Summary** — What the quest is about.
- **Hint** — A highlighted tip on how to progress it.

Quests are stored inside `$quests`, so stepping **Back** / **Forward** or saving/loading slots preserves the exact quest state for that timeline step.

### A. Starting & Updating Quests (Shorthand Statements — Recommended)
Use these inside `onFirstVisit`, `onEnter`, choice `effects`, or inline `<<...>>` tags inside prose:

| Action | Syntax | Example |
| :--- | :--- | :--- |
| Start (or overwrite) a quest | `questAdd(id, title, summary, hint)` | `"questAdd(\"vip_upgrade\", \"First-Class Upgrade\", \"Secure a first-class seat before Gate B17 closes.\", \"Call the executive travel desk or speak with Ryan.\")"` |
| Update only the progression hint | `questHint(id, hint)` | `"questHint(\"vip_upgrade\", \"The travel desk denied you. Pay $300 at the gate or hear Ryan out.\")"` |
| Update summary and/or hint | `questUpdate(id, summary, hint)` | `"questUpdate(\"vip_upgrade\", \"Board first class alongside Ryan.\", \"Head to the gate desk with your card.\")"` *(pass `\"\"` as `summary` to keep the existing summary)* |
| Mark a quest completed (removes from active Journal) | `questComplete(id)` | `"questComplete(\"vip_upgrade\")"` |
| Delete a quest completely | `questRemove(id)` | `"questRemove(\"vip_upgrade\")"` |

**Inline Passage Example:**
```text
<<questAdd("hotel_decision", "Evening Accommodations", "Decide where you are staying during the convention.", "Check in with Ryan at the hotel front desk.")>>
```

### B. Structured JSON Quest Operations
If you prefer structured JSON objects in `onFirstVisit`, `onEnter`, or choice `effects`:

```json
"effects": [
  {
    "op": "questAdd",
    "id": "hotel_decision",
    "title": "Evening Accommodations",
    "summary": "Decide whether to share the penthouse or pay for your own room.",
    "hint": "Speak with the front desk or save at least $280."
  },
  {
    "op": "questUpdate",
    "id": "hotel_decision",
    "summary": "Your stipend covers a private room if you want distance from Ryan.",
    "hint": "Choose 'Book a regular room out of pocket' in the lobby."
  },
  {
    "op": "questComplete",
    "id": "hotel_decision"
  }
]
```

> **Tip:** Both `"questUpdate"` and `questUpdate(...)` update only the fields you supply—so you can refresh just the `"hint"` without rewriting the `"summary"`. Both structured operations and `questAdd(...)` also work conditionally (e.g., `"condition": "$money < 280"`).

### C. Checking Quests in Conditionals
- `hasQuest("vip_upgrade")` — `true` while the quest is active in the Journal.
- `questCompleted("vip_upgrade")` — `true` after `questComplete("vip_upgrade")` has been called.

```text
<<if hasQuest("hotel_decision")>>You still haven't settled where you're sleeping tonight.<<endif>>
```

---

## 10. Testing Your Scenes in the App

1. Run `npm test` to execute the automated unit and scene-rendering regression suite (checks expression math, randomness, cross-block conditionals, React rendering, name capitalization, quests, and all scenes in `src/stories/scenes/`).
2. Run `npm run dev` to launch the app on port `3000`.
3. Open **Variables & Scenes** in the left sidebar (after unlocking **Dev Mode**) to inspect all live variables, create/modify test variables on the fly, check for broken choice links, and jump directly to any scene in `src/stories/scenes/`.
4. Switch between **Light**, **Sepia**, and **Dark** modes at the bottom of the sidebar to verify how your scene prose and illustrations look in every theme.
