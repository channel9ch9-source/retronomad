# Collector journey audit · 12 December 2026

The main risk to a first visit is the gap between finding a game and finding a copy. Public UK visitors can specify and save a target. They cannot retrieve UK inventory yet. Keep that distinction visible before they spend time filtering. US offers have separate PriceCharting coverage. Automatic alerts remain off.

## Findings and changes

| Priority | Observation | Change and acceptance check |
| --- | --- | --- |
| High | An unknown title could relabel Silent Hill examples as results for the query. | Keep the labelled initial example. Clear cards on edits, ambiguity or a miss. Try an unknown title and check for recovery guidance and zero examples. |
| High | Saving from the catalogue silently applied a £100 maximum. This could exclude sought-after expensive games. | Start and reset uncapped. Save Shenmue from the catalogue and check for a blank limit. Preserve an explicit £100 through delayed owner access checks. Existing stored budgets are untouched. |
| High | Changing the game in a reopened hunt could replace the original target. | Save Final Fantasy VII at £41.35, reopen it, then save Silent Hill. Check that both remain. Editing only filters should still update the original. |
| High | Opening a private UK hunt through Saved Hunts lost the path back to private search. | Preserve the return path for UK hunts, recheck capability and wait for an explicit search. US hunts keep the public path. Navigation grants no access or review consent. |
| Medium | The public UK action promised listings and alert availability was unclear. | Use Find game for public UK search. Explain the available routes on the homepage and distinguish an alert preference from delivery in Saved Hunts. |
| Medium | Game suggestions and filter state were difficult to identify with assistive technology. Six Listing Checker controls lacked programmatic labels in the scan. | Label controls, expose selection and pressed state and check Arrow Down followed by Enter. |

## Offline verification

Chromium at 320, 390 and 1366 CSS pixels covered home, search, catalogue, Saved Hunts, account, Listing Checker, about, privacy, terms and the UK PAL guide. The initial page checks found no horizontal document overflow or uncaught page errors. Exercised navigation, keyboard selection, switching UK and US modes, price persistence, saving a preference, pause and resume, and the Listing Checker example. With simulated private inventory, checked filtering, comparing copies and closing the comparison without extra marketplace lookups.

These checks cover behaviour with fixtures. They do not establish real inventory quality, signed-in sync, email delivery, accessibility conformance or conversion. No customer study was performed.

## Next decisions

1. Check fairness when several due hunts compete for limited requests. Measure which hunts wait and how long. Keep the existing quota assumption while eBay's reply is pending.
2. Check whether collectors understand which edition and completeness combinations map to a shared preference. Show the effective constraint before save if their selections lose precision.
3. When authorised, compare known available copies with retrieved and classified results. Track missed copies separately from uncertain matches. Before expanding access, ask collectors to find a suitable copy, explain why it qualifies and reopen a saved hunt without coaching.
