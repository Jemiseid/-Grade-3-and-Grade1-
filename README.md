# -Grade-3-and-Grade1-

የ1ኛ ክፍልና የ3ኛ ክፍል የጥናትና የፈተና PWA ፕሮጀክቶች ጥገና።

## በዚህ ቅርንጫፍ ላይ የተደረገው

- `grade1-study/` — የ1ኛ ክፍል ሙሉ PWA (ዑበይዳ ሐሰን ኢብራሂም)፣ ከሚከተሉት ጥገናዎች ጋር፦
  - **Collapse / Uncollapse**፦ የጎን ማውጫ ማጥፋት/መክፈቻ አዝራር (በማውጫው ውስጥና በአናት መሣሪያ አሞሌ)፣ `aria-expanded` / `aria-controls`፣ `Alt + C` እና `Escape` የቁልፍ ሰሌዳ ድጋፍ፤ ሁኔታው በ `localStorage` ይቀመጣል። እንዲሁም የሙሉ ማብራሪያ ክፍሎችና የፈተና ክፍሎች ሊታጠፉና ሊዘረጉ ይችላሉ።
  - **የፈተና ውጤት መዝገብ**፦ እያንዳንዱ ውጤት (`score`, `total`, `percentage`, `timestamp`, `subject/book`, `chapter`, `mistakes`) ለተመዘገበም ሆነ ለእንግዳ ተጠቃሚ በ `localStorage` (`grade1_exam_results_v1` + ነባሩ `grade1_userdata_v1_*` `examHistory` schema) ይቀመጣል፤ ገጹ እንደገና ሲከፈት የተመረጡ መልሶችና «33 / 33» የሚለው ውጤት ይመለሳል።
  - **የስህተት ትንተና (Mistake Review)**፦ የተሳሳቱ ጥያቄዎችን፣ የተማሪውን ምርጫ፣ ትክክለኛውን መልስና ቀላል ማብራሪያ የሚያሳይ ክፍል ከፈተናው በታችና በዳሽቦርዱ የውጤት ማጠቃለያ ውስጥ ይታያል።
  - Offline PWA (`service-worker.js` cache `v7`)፣ Day/Night ገጽታ፣ የፊደል መጠን (U- / U / U+)፣ ተከታታይ ✓ እድገትና የህትመት ባህሪያት ሳይበላሹ ተጠብቀዋል።

## ማረጋገጫ

```bash
cd grade1-study
npm run build
```

`OK` መታተሙን ያረጋግጣል (13 ፋይሎች syntax፣ 6 ትምህርቶች / 44 ምዕራፎች / 1584 ጥያቄዎች + የአዲሶቹ ባህሪያት ጥበቃ)።

## የ3ኛ ክፍል ማስታወሻ

`https://grade3-study.vercel.app` የሚገነባው ከግል (private) `Jemiseid/grade3-study` repo ሲሆን፣ በዚህ ክፍለ-ጊዜ ላይ ለዚያ repo መጻፍ/PR መክፈት ፈቃድ የለም (GitHub 403)። ለዚህም `grade3-study` ላይ ቀጥተኛ PR ማቅረብ አልተቻለም፤ ፈቃድ ከተሰጠ በኋላ ተመሳሳይ ጥገና ይተገበራል።
