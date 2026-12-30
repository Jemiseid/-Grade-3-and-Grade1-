# grade3-study — Collapse / Uncollapse Drop-in Patch

`https://grade3-study.vercel.app` ከግል (private) `Jemiseid/grade3-study` repo ይሠራል። በዚህ ክፍለ-ጊዜ ላይ ያንን repo ማግኘት/መጻፍ (GitHub 403) ስለማይቻል፣ ለዚያ repo ዝግጁ የሆነ **drop-in** ጥገና እዚህ ቀርቧል።

## እንዴት መተግበር እንደሚቻል

1. `collapse-delegation.js` እና `collapse-delegation.css` ወደ `Jemiseid/grade3-study` root ይገልብጡ።
2. `service-worker.js` ን በዚህ ፎልደር ካለው ይተኩ (`saad-hasan-study-pwa-v3` cache + አዲሶቹ ፋይሎች)።
3. በ `index.html` `<head>` ውስጥ፦
   `<link rel="stylesheet" href="./collapse-delegation.css" />`
4. በ `index.html` መጨረሻ፣ ከ `<script defer src="./js/app.js"></script>` በኋላ፦
   `<script defer src="./collapse-delegation.js"></script>`
5. Commit → PR → merge to `main` (Vercel በራሱ ያሰማራል)።

## ምን ይሠራል

- **Event delegation** (`document` ላይ አንድ click + keydown listener)፦ ይዘት በዳይናሚክ እንደገና ቢሳልም toggle አይቋረጥም።
- **Sidebar**፣ **የመጽሐፍ አካውንዲዮን**፣ **የምዕራፍ ካርዶች** እና **የኖት/ፈተና ክፍሎች** ሊታጠፉና ሊዘረጉ ይችላሉ።
- `aria-expanded` / `aria-controls`፣ `Enter` / `Space` እና `Alt + C` / `Escape` የቁልፍ ሰሌዳ ድጋፍ።
- ሁኔታው በ `localStorage` (`grade3_collapse_v2`) ይቀመጣል።
- Day/Night mode፣ U-/U/U+ ፊደል፣ የፈተና ውጤት መዝገብ እና **በICT ውስጥ «አሳይ / Show English» toggle** (እንግሊዝኛው ጥያቄ በአማርኛ ዋና + በአሳይ ብቻ የሚታይ) ሳይነኩ ይቆያሉ፤ የእንግሊዝኛና Spoken English ብቻ በእንግሊዝኛ ይቀራሉ።
