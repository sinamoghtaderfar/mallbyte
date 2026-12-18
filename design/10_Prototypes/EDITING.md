# Running and editing a journey

Open [index.html](index.html) from the extracted archive. Use the journey dropdown, **Back** and the labeled action. The last action replays. The screen scrolls independently inside the player. **1∶1** restores source width, and **Fit** shrinks wide views. Use HTML and PNG to compare. Browser history handles free exploration.

For an end-to-end narrative, follow the top actions. Some in-screen links enter Explore. Most route anchors resolve to a sample of the destination template. Search, category, sort and selected buttons have fixed examples. Native catalog selects change among four locales and three preferences. System follows the browser. The player can fall back to an English desktop view when another combination is unavailable. Desktop and mobile menu examples use different viewports. The offline controls simulate selected transitions only.

Purchase, payment, returns, ticket and approval records are independent synthetic examples. The item chosen in the demonstration cart and the existing payment order can have different totals. J08 compares an account without an application to an approved seller. J13 compares two stock actions. These sequences do not establish that one click changes the underlying records. Do not use the demos to test authentication, permissions, payment processing, validation or persistence. Forms have no live submission endpoint.

## Edit

1. Choose a key from [screen-inventory.json](../13_Documentation/screen-inventory.json). Edit the corresponding HTML and shared styles in a copy. Existing page artwork uses relative paths. For isolated pages keep the shared asset and prototype folders available.
2. Use a URL fragment such as #frame=products--fa or #J01/3. Step indices begin at zero. In [data.js](data.js), change the flows array to edit the player. Each keys array needs exactly one more entry than its steps array. The notes describe preconditions or boundaries.
3. Keep the parallel source [journeys.json](journeys.json), diagrams in 06_User_Flows, and flows in 01_Figma/Mallbyte.design.json in sync manually. Each is a standalone export. [viewer.js](viewer.js) handles playback and [links.js](links.js) handles in-screen shortcuts. Use a new file to re-import revised Figma data.
4. A keyboard review should use the live application. The archive is a presentation surface. It does not rehydrate React, run focus traps or expose every live announcement.
