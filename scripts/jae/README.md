# JAE exam workshop

Open `/jae-math/zh/prep/` or `/jae-math/prep/`. Language switching includes a parallel Chinese–English question display. The exam workshop is separate from the original classroom player and links back to it.

## Teacher workflow

1. Compare JM01 and JM02 under Topics. Select an item count to inspect its source questions. Each parent is counted once per topic in the selected range. A question can have several topics, so column totals can overlap.
2. Open Questions to inspect a source, its reasoning, and a teaching level. Adjustments are local. Use Add for individual questions or select a marks target for a combination of unused questions with confirmed allocations.
3. Use Make variant or Write a question to create a private version. Check the translated wording, answer, working, and inherited source diagram before teaching. Edit a saved item as a new version to preserve the original.
4. In Compose, set a class, name, topic, order, practice time, answer space and custom marks. Student print excludes solutions. Teacher keys, editable JSON exports and the complete offline workshop include answers and should stay with the teacher.
5. Start timed practice. JM02 requires three parent questions from five before starting. Objective responses are checked on submission. Review written reasoning, add a mark where an allocation exists, identify an error, and choose another year for practice. Review tags guide the teacher. They are not diagnoses of individual students.
6. Export a question, paper or the full library before switching devices or moving the offline file. Use Import to compare versions, merge copies, or confirm a complete restore. Practice attempts, marks given to a learner and feedback are stored separately on the current browser and do not travel with teacher materials. Browser data can be cleared or unavailable. A file opened from another path can have separate storage.

## Evidence and limits

- The bilingual teaching versions reference 12 official papers. The published links and SHA-256 digests are in `sources.json`. The offline edition includes teaching text, diagrams, solutions, fonts and scripts. Official PDF links and the original website pages require a network connection.
- Each token in `catalog.py` matches a question ID in the checked manifest. The first digit indicates direct application, connected steps or transfer. Remaining symbols refer to the topic dictionary in that script. Reasons cite item-specific hints or constraints. These are teaching suggestions. There are no candidate score data.
- The printed written allocations cover 197 items. The 90 choice items have no verified per-item allocation in the archived yearly papers. They remain unweighted unless a teacher assigns a value in a custom paper. JM01 has five written questions worth eight marks each. JM02 offers five questions worth twenty marks each and requires three. The available-question sum and attainable total differ.
- Suggestions for correction use topic and text cues. For follow-up, confirm the student's reasoning before selecting a cause. Cross-year suggestions use common topics, paper and correction focus. The endpoint pair from 2026 and 2023 is explicitly linked.
- `public/prep/legacy.js` integrates the two existing bank indexes with the shared compiled script under `public/_astro/`. Preserve its import and level, year, source and review filters if replacing the upstream export. The legacy source flags stay separate from teaching suggestions.
- KaTeX is bundled locally under `public/prep/vendor/` with its license. Its fonts come from existing public assets. Teacher-authored strings are escaped, math uses untrusted mode and imported files cannot supply SVG.

## Repeat the checks

Run these commands from the site root. Python uses the standard library. The optional source check requires Poppler's pdftotext and the twelve source PDFs named by paper ID.

```powershell
python scripts/jae/audit.py
python scripts/jae/audit.py --papers 'path/to/PDFs'
pnpm run build
python scripts/jae/audit.py --tree dist
node scripts/jae/smoke.cjs
python scripts/jae/portable.py
$env:JAE_FILE = '../../delivery/JAE/JAE.html'
$env:JAE_QA = 'scripts/jae/.qa/portable'
node scripts/jae/smoke.cjs
```

The browser suite needs Playwright and Chromium. Set `JAE_BROWSER` to an installed Edge executable if required. Use `NODE_PATH` if Playwright belongs to another local installation. Tests create a clean browser profile and write only synthetic files to the ignored QA folder by default. File testing disables the network and checks a fresh profile restore. Clear the two JAE variables before testing the served build again.

To deliberately regenerate the catalog and legacy indexes from the checked sources, run `python scripts/jae/catalog.py --papers 'path/to/PDFs'`. The portable packaging step is independent of the existing site build and takes an optional `--out` path.
