# -Grade-3-and-Grade1-

የ1ኛ ክፍልና የ3ኛ ክፍል የጥናትና የፈተና PWA ፕሮጀክቶች ጥገና።

## በዚህ ቅርንጫፍ ላይ የተደረገው

- `grade1-study/` — የ1ኛ ክፍል ሙሉ PWA (ዑበይዳ ሐሰን ኢብራሂም)፦
  - **Event-delegation Collapse / Uncollapse** (`js/collapse-delegation.js`)፦ በ `document` ላይ አንድ delegated `click` እና `keydown` listener፤ ይዘት በዳይናሚክ እንደገና ቢሳልም toggle አይቋረጥም። የጎን ማውጫ፣ የመጽሐፍ አካውንዲዮን፣ የኖት ክፍሎች፣ የምዕራፍ ካርዶችና የፈተና ክፍሎች ሊታጠፉና ሊዘረጉ ይችላሉ። `aria-expanded` / `aria-controls`፣ `Enter` / `Space`፣ `Alt + C` / `Escape` እና `localStorage` (`grade1_collapse_v2`) persistence አካትቷል።
  - **የፈተና ውጤት መዝገብ** (`33 / 33` ዳግም ሲከፈት ይመለሳል)፣ **Mistake Review**፣ የዳሽቦርድ ውጤት ማጠቃለያ፣ Day/Night፣ U-/U/U+ ፊደልና offline PWA (`service-worker.js` cache `v8`) ተጠብቀዋል።
- `grade3-study/` — ለ `https://grade3-study.vercel.app` ዝግጁ **drop-in** ጥገና (`collapse-delegation.js`, `collapse-delegation.css`, `service-worker.js` cache `v3`, `README.md`)፦ በ `Jemiseid/grade3-study` (private) ላይ ለመተግበር የሚያስፈልግ መመሪያ፤ Day/Night እና በ ICT ውስጥ «አሳይ / Show English» toggle ሳይነኩ ይቆያሉ።

## ለምን collapse/uncollapse ቀረ?

- በመጀመሪያው ጥገና ቁልፎች በእያንዳንዱ `render()` ጊዜ በ `querySelectorAll(...).addEventListener(...)` ይታሰሩ ነበር፤ ገጹ ዳግም ሲሳል (ለምሳሌ መልስ ሲመረጥ) አሮጌው DOM ስለሚወገድ ቁልፎቹ ይሰበሩ። በተጨማሪም የምዕራፍ ካርዶች ምንም toggle አልነበራቸውም።
- መፍትሄው event delegation ነው፦ አንድ listener በ `document` ላይ ይቆማል፤ ሁኔታውም በ `localStorage` ይቀመጣልና ከዳግም ክፍት በኋላም ይመለሳል።

## ማረጋገጫ

```bash
cd grade1-study
npm run build
```

`OK` መታተሙን ያረጋግጣል (14 ፋይሎች syntax፣ 6 ትምህርቶች / 44 ምዕራፎች / 1584 ጥያቄዎች + የ event-delegation ጥበቃ)።

## የ3ኛ ክፍል ፈቃድ ማስታወሻ

`Jemiseid/grade3-study` የግል repo ስለሆነ በዚህ ክፍለ-ጊዜ ውስጥ መጻፍ/PR መክፈት ፈቃድ የለም (GitHub 403)፤ ስለዚህ ዝግጁ የሆነው drop-in ፕሮጀክት እዚህ በ `grade3-study/` ውስጥ ቀርቧል።
