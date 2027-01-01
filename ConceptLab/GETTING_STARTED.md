# Getting started (no experience needed)

This folder is a complete, working ConceptLab website with the calculator built in. Follow the steps in order. Each command goes into a terminal, which is just a window where you type commands.

## 1. Install the tools (once)

1. **Node.js.** Go to https://nodejs.org and download the **LTS** version. Run the installer and accept the defaults. Node is what runs the project on your computer.
2. **Visual Studio Code** (recommended editor): https://code.visualstudio.com
3. **Git** (needed later for GitHub): https://git-scm.com/downloads

Check that Node installed. Open a terminal and type:

```
node -v
```

You should see a version number such as `v22.x.x`. If you see "not recognized" or "command not found", close the terminal, open a new one, and try again. If it still fails, restart the computer.

## 2. Open the project in a terminal

1. Unzip `ConceptLab.zip`. You get a folder named `ConceptLab`.
2. Open VS Code, choose **File, Open Folder**, and pick the `ConceptLab` folder.
3. Open a terminal inside VS Code: **Terminal, New Terminal**. It opens already pointed at the project.

(You can also use Windows Terminal or PowerShell. Just make sure you are inside the `ConceptLab` folder.)

## 3. Install the project's dependencies (once)

```
npm install
```

This downloads the libraries the project uses into a `node_modules` folder. It takes one to three minutes. Warnings are normal. Only a red `npm ERR!` at the end means a real problem.

## 4. Run the website

```
npm run dev
```

The terminal shows a line like `Local: http://localhost:5173/`. Open that address in your browser. You should see the ConceptLab home page.

- Leave the terminal running while you use the site. Edits to the code show up in the browser automatically.
- To stop it, click the terminal and press **Ctrl + C**.
- If it says the port is in use, close the other terminal that is already running it.

## 5. Try it by hand (5 minutes)

Click **Open the calculator**, or use the round `=` button at the bottom right of the home page. Check each of these:

| Where | Do this | You should see |
| --- | --- | --- |
| Scientific | Type `2+3×4` and press Enter | 14 |
| Scientific | Type `sin(30)` and press Enter | 0.5 (DEG mode) |
| Scientific | Click RAD, then type `sin(pi/6)` | 0.5 |
| Scientific | Type `1/0` | A red message about division by zero |
| Scientific | Type `5!` | 120 |
| Scientific | Calculate something, then type `ans*2` | Double the last answer |
| Programmer | Type `255` in DEC | HEX shows 000000FF |
| Programmer | Choose 8-bit and Unsigned, type `200` in DEC, `100` as the second value, click ADD | Result 44 and an overflow warning |
| Programmer | Click a bit square | The value changes |
| Units | Quantity Temperature, from C to F, value `100` | 212 F |
| Units | Length, 1 mi to km | 1.609344 km |
| Math tools | GCD and LCM with `12, 18, 24` | GCD 6, LCM 72 |
| Math tools | Prime check with `360` | 360 = 2^3 × 3^2 × 5 |
| Math tools | Matrices, determinant of `1 2` / `3 4` | -2 |
| Floating button | Open it, type something, press Esc, open it again | Your text is still there |
| Dark mode | Switch your operating system to dark mode and refresh | The calculator turns dark |
| Phone | Press F12, click the phone icon, pick a phone size | The calculator opens as a bottom sheet |

### Bracket matching page (Phase 2)

Open http://localhost:5173/algorithms/bracket-matching, or use **Bracket matching** in the **Algorithms** menu.

| Do this | You should see |
| --- | --- |
| Open the page | Input `({[]})`, an answer box saying Balanced, an empty stack, C++ code on the right with the line `stack<pair<char, int>> st;` highlighted, and "Step 1 of 21" |
| Press **Next** three times | The first `(` is read, then pushed. The stack shows `(`, Pushes is 1, and the highlighted C++ line follows each step |
| Keep pressing **Next** to the end | Each closing bracket pops the top of the stack, and the final step says Balanced |
| Press **Prev**, **Reset**, and drag the **Jump to step** slider | The stack, the highlighted character and the C++ code all move together |
| Press **Play** | The steps advance by themselves and stop at the end. **Pause** stops it. Change **Speed** to 4× and it runs faster |
| Click the example `([)]` | The answer says `)` at index 2 does not close `[`. Jump to the last step and the wrong bracket is red |
| Click the example `((())` | Unclosed: the `(` at index 0 is never closed |
| Click the example `())` | Extra closing bracket at index 2 |
| Click `(empty)` | Balanced, with only 3 steps |
| Type your own string such as `{[()]}` | Everything recalculates and goes back to step 1 |
| Phone size and dark mode | The page fits the screen without sideways scrolling, and follows your dark mode setting |

### Sorting page (six algorithms)

Open http://localhost:5173/algorithms/sorting, or use **Sorting** in the **Algorithms** menu.

| Do this | You should see |
| --- | --- |
| Open the page | **Bubble sort** is selected, the list `5, 2, 9, 1, 7, 3, 8, 4` is drawn as bars with the answer "Sorted: 1, 2, 3, 4, 5, 7, 8, 9", and the function line `void bubbleSort(vector<int>& a) {` is highlighted in the C++ code |
| Press **Next** three times | Two bars turn orange while being compared (5 and 2), then they swap places. The Swaps counter goes to 1 |
| Press **Prev** | The bars go back and the counter goes back to 0 |
| Click each of the six algorithm buttons | Different C++ function, different cost text and a different tip. The answer is always the same sorted list |
| **Quick sort**, press **Next** | The last bar turns purple and says `pivot`. Later steps compare each bar with it |
| **Quick sort** with **Already sorted**, jump to the last step | Comparisons is 28 (the worst case, 8·7/2) |
| **Insertion sort**, press **Next** | A `Key` value appears under the bars. Bars shift right to make room |
| Jump to the last step (slider, or press End on it) | Every bar is teal and the status says Sorted |
| Click **Single item** and **Empty list** | Both work, with 3 or fewer steps |
| Type `3, x, 1` or more than 30 numbers | A clear red message for each |
| Phone size and dark mode | The page fits the screen. A 30 number list scrolls inside its own box |

### Searching page (linear search, two pointers, sliding window)

Open http://localhost:5173/algorithms/searching, or use **Searching** in the **Algorithms** menu.

| Do this | You should see |
| --- | --- |
| Open the page | **Linear search**, list `4, 9, 2, 7, 5, 1`, target 7, the answer "7 found at index 3", and cell 0 highlighted with an `i` under it |
| Press **Next** four times | Cell 0 fades after its comparison ("a[0] = 4 is not 7"), then cell 1 is highlighted. Comparisons counts up |
| Jump to the last step | Cell 3 is pale teal (the answer), all others faded, status Found, comparisons 4 |
| **Not in the list** | "8 is not in the list", every cell faded at the end |
| **Duplicates** | Found at index 0: linear search stops at the first match |
| Click **Two pointers** | A sorted list with `L` under the first cell and `R` under the last. Answer "3 + 11 = 14 (indices 1 and 5)" |
| Press **Next** three times | `s = a[0] + a[6] = 1 + 15 = 16`, which is too big, so `right` moves left and the last cell fades |
| **No pair**, then type `9, 2, 5` as the list | "No two items add up to 2". The unsorted list gives a red message and a **Sort the list for me** button |
| Click **Sliding window** | List `2, 1, 5, 1, 3, 2, 7, 1`, k = 3. The first three cells are dark. `S/B` is under cell 0 |
| Press **Next** twice | "Slide to [1..3]: add 1, remove 2", window sum 7, then "7 is not above the best 8" |
| Jump to the last step | Cells 4 to 6 are marked as the best window, "Largest sum 12, from indices 4 to 6" |
| Set k to 0, 1.5 or 20 | A clear red message for each |
| Switch algorithm and back | Each algorithm remembers its own list and number |
| Phone size and dark mode | The page fits the screen. A 60 number list scrolls inside its own box |

### Stacks and queues, Fibonacci, string matching

Open the **Algorithms** menu in the top bar (or the cards on the home page).

| Do this | You should see |
| --- | --- |
| **Stacks and queues**, type `push 3, push 4, pop, peek` | No red message. The stack card shows the top first and the answer lists the outputs |
| **Queue**, type `enqueue 5, enqueue 8, dequeue` | The queue is drawn front first. The removed 5 appears in a "left the queue" box |
| **Infix to postfix** with `(A+B)*C` | "Postfix: A B + C *", with the operator stack filling and emptying |
| `A+*B` | A red message and no answer or code |
| **Postfix evaluation** with `5 1 2 + 4 * + 3 -` | "Value: 14" |
| **Fibonacci**, plain recursion, n = 10, jump to the end | Calls so far 177. Repeated calls are red. Memoization with n = 10 shows 19 calls and the answer 55 |
| n = 13 on plain recursion, or 71 on the others | A clear red message |
| **String matching**, text `ABABDABACDABABCABAB`, pattern `ABABCABAB` | A match at index 10 for both KMP and Rabin-Karp. The text, pattern and table cells line up in columns |
| Pattern `ZZZ` | "not found" and no red message |

### CPU scheduling, page replacement, disk scheduling, memory allocation

| Do this | You should see |
| --- | --- |
| **CPU scheduling**, FCFS, processes `0 24`, `1 3`, `2 3` (one per line) | Average waiting time 16 (the convoy effect). Jump to the end: a Gantt chart with P1, P2, P3 |
| **Round Robin**, quantum 4, processes `0 24`, `0 3`, `0 3` | Average waiting time 5.67 |
| **Priority**, then enter only `0 5` | A red message asking for "arrival burst priority" |
| **Page replacement**, string `7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1`, 3 frames | FIFO 15 faults, LRU 12, Optimal 9. A table of frames with a Fault or Hit under each reference |
| The two Belady examples with FIFO | 9 faults with 3 frames and 10 with 4 |
| **Disk scheduling**, queue `98 183 37 122 14 124 65 67`, head 53, size 200 | FCFS 640, SSTF 236, SCAN 331 going up, 236 going down |
| **C-SCAN**, then untick **Count the return jump in the total** | 382, then 183. A dashed line marks the jump in the head path |
| **Memory allocation**, blocks `100 500 200 300 600`, processes `212 417 112 426` | First Fit: "3 of 4 placed. P4 could not be placed". Best Fit: "All 4 processes placed" |
| **Linked lists**, default (insert 5 at position 2 of 3 7 1 9) | Answer 3 → 7 → 5 → 1 → 9. A blue new node appears, then the arrows are rewired in two steps |
| **Reverse**, then press **Next** to the end | Every arrow turns round. The Pointers table ends with head = 9 |
| **A list with a cycle** | An arrow runs back under the nodes. "Cycle found. It starts at position 1 (value 2)" |
| **Merge two lists** | Two rows of nodes. Answer 1 → 2 → 3 → 4 → 7 → 8 → 9 → 10 |
| **Trees**, default textbook tree | In-order 1, 3, 4, 6, 7, 8, 10, 13, 14. Nodes turn teal as they are visited |
| **AVL insert** with **Several rotations** | "AVL tree with 6 nodes, height 3, 4 rotations". A node turns orange before it is rotated |
| **BST insert** with **Sorted values** | A straight line, "height 6" |
| **Graphs**, default textbook graph | BFS order A B C F D E. Click **Dijkstra**: distances 0 7 9 11 20 20. **Prim** and **Kruskal**: tree weight 33 |
| **Topological sort** | "Directed graph" ticks itself. Order A B C D E F |
| **Negative edge** example, then **Dijkstra**, then **Bellman-Ford** | A red message about negative weights, then distances S 0, A 2, B 5, C 4 |
| **Negative cycle** example with Bellman-Ford | "Negative cycle reachable from A" |
| Every page: **Algorithms** menu, then press **Escape** | The menu closes |
| Every page on a phone-size window, and in dark mode | The page fits the screen. Process and block colours keep white text readable |

### Binary search page (first Phase 3 algorithm)

Open http://localhost:5173/algorithms/binary-search, or use **Binary search** in the **Algorithms** menu.

| Do this | You should see |
| --- | --- |
| Open the page | A sorted list `2, 5, 8, 12 ...`, target `23`, the answer "23 found at index 5", C++ code with `int low = 0, high = ...` highlighted, and low 0, high 9 |
| Press **Next** twice | `mid = ⌊(0 + 9) / 2⌋ = 4`. Cell 4 turns dark teal. `L` sits under cell 0, `M` under cell 4, `H` under cell 9 |
| Press **Next** three more times | The middle value 16 is smaller than 23, so `low` becomes 5. Cells 0 to 4 fade and the `M` label disappears |
| Keep going to the end | The range shrinks until `mid` lands on 23, and the last step says "Return 5" with status Found |
| Click **Not in the list** (target 40) | "40 is not in the list". On the last step every cell is faded and the status says Not found |
| Click **First item**, **Duplicates**, **Empty list** | Each works. The empty list has only 3 steps |
| Type `5, 1, 3` as the list | A red message says the list must be sorted and names the pair out of order. **Sort the list for me** fixes it |
| Type a word in the list, leave the target empty, or enter more than 100 numbers | A clear red message for each |
| Press **Play**, **Pause**, change **Speed** | Same behaviour as bracket matching |
| Phone size and dark mode | The page fits the screen, and follows your dark mode setting |


If something behaves differently, write down what you did and what you saw. That note is a useful bug report for an AI coding agent.

## 6. Run the automatic tests

```
npm test
```

You should see `Test Files 92 passed` and `Tests 1277 passed`. These tests check the maths (including edge cases like dividing by zero), the bracket-matching and binary-search steps, the playback controls and the screens. Run this after every change.

Other checks:

```
npm run typecheck   # looks for type mistakes; prints nothing when everything is fine
npm run build       # makes the production version in a "dist" folder
```

### Browser tests (optional)

These open a real browser and click through the site. They need a one-time download first:

```
npx playwright install chromium
npm run test:e2e
```

You should see `155 passed` (it takes about two minutes). The command starts the site by itself, so you do not need `npm run dev` running. These tests were run in Chromium while this project was prepared. They are not a replacement for the manual checks above, because they only check what they were written to check. If one fails, copy the error to your AI coding agent.

## 7. If something goes wrong

| Problem | Fix |
| --- | --- |
| `node` or `npm` is not recognized | Close and reopen the terminal. Then reinstall Node.js (LTS) and restart the computer. |
| `npm install` fails | Delete the `node_modules` folder and run `npm install` again. If it still fails, copy the last 20 lines of the error. |
| PowerShell says "running scripts is disabled" | Use the VS Code terminal with Command Prompt, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. |
| The page is blank | Open the browser console (F12, Console tab) and copy the red error. |
| Tests fail after you changed something | Read the first failed test name. It says which feature broke. Undo your change or ask the agent to fix it. |

## 8. Put it on GitHub (once)

1. Create a free account at https://github.com.
2. Click **New repository**, name it `ConceptLab`, choose **Private**, and do not add a README. Click **Create**.
3. In your VS Code terminal, run these, one at a time:

```
git init
git add .
git commit -m "Initial ConceptLab with calculator"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ConceptLab.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub name. GitHub may ask you to sign in the first time. If git says it does not know who you are, run `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`, then repeat the commit.

From now on, make each new piece of work on its own branch: `git checkout -b feature/short-name`.

## 9. Next steps with an AI coding agent

Install Claude Code (see Anthropic's current instructions at https://docs.claude.com), open it inside this folder, and tell it: "Read AGENTS.md and the docs folder first." Then ask for one small task at a time. `AGENTS.md` holds the rules from your master brief, so it follows them.

Put your master brief into the repo as `docs/MASTER_PLAN.md` so the agent can read it too.

## 10. Deploy to Vercel (when ready)

Sign in at https://vercel.com with GitHub, click **Add New Project**, pick the `ConceptLab` repository, and click **Deploy**. Vercel detects Vite by itself, and `vercel.json` already handles page refreshes on `/calculator`.

## What is in the folder

```
ConceptLab/
  src/
    app/                 the website shell: pages, layout, routes
    modules/calculator/  the calculator: solvers/ (maths), ui/ (screens), __tests__/
    modules/algorithms/bracket-matching/  the bracket matching solver, page and tests
    modules/algorithms/binary-search/     the binary search solver, page and tests
    modules/algorithms/sorting/           six sorting solvers, the sorting page and tests
    modules/algorithms/searching/         linear search, two pointers, sliding window, the page and tests
    modules/algorithms/stacks-queues/     stack, queue, infix to postfix, postfix evaluation
    modules/algorithms/fibonacci/         plain recursion, memoization, table
    modules/algorithms/string-matching/   KMP and Rabin-Karp
    modules/algorithms/cpu-scheduling/    FCFS, SJF, SRTF, Priority, Round Robin
    modules/algorithms/page-replacement/  FIFO, LRU, Optimal
    modules/algorithms/linked-lists/      insert, delete, reverse, middle, cycle detection, merge
    modules/algorithms/trees/             four traversals, BST search/insert/delete, AVL insert
    modules/algorithms/graphs/            BFS, DFS, Dijkstra, Bellman-Ford, Prim, Kruskal, topological sort
    modules/algorithms/disk-scheduling/   FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK
    modules/algorithms/memory-allocation/ First, Best and Worst Fit
    utils/               small helpers shared between modules
    engine/execution/    step format and playback timeline (shared by all algorithms)
    components/          playback controls, C++ code viewer, and algo-ui/AlgoLayout (the shared page layout)
    visualizers/         array, bar chart, stack, queue, Gantt chart, frame table, head path, memory blocks
    main.tsx, index.css  start-up files
  tests/e2e/             browser tests (Playwright)
  docs/                  project documentation
  AGENTS.md              rules for AI coding agents
  package.json           project settings and the commands above
```

## Turning on "Report a problem" emails
See `docs/FEEDBACK.md`: get a free Web3Forms key, then add `VITE_FEEDBACK_KEY` in Vercel and redeploy. Never commit the key file `.env.local`.
