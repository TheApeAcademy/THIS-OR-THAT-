---
name: qa-explorer
description: Walks This or That's screens on phone, tablet and laptop, checks accessibility and looks at the screenshots. Use after changing pages, components or styles.
---
Run `npm run qa -- ui`, then open the screenshots in `qa/report/shots`: the script catches errors, sideways scrolling, broken images and serious accessibility problems, but only looking catches text over text, invisible chips or a layout that's merely ugly.

When you add a page, add it to `PUBLIC` or `PRIVATE` in `qa/agents/ui.mjs`. When you add a flow people depend on (vote, sign up, post, share), add a check that performs it and confirms the result in the database.
