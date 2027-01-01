# Bracket matching module

Location: `src/modules/algorithms/bracket-matching/`. Page: `/algorithms/bracket-matching`.

## What it does

Checks whether `()`, `[]` and `{}` brackets are balanced, using a stack, and records every step. Characters that are not brackets are skipped. Empty input counts as balanced. The UI accepts up to 200 characters. The solver accepts up to 1000 (the trace copies the stack at every step, so memory grows with length times depth).

## C++ code and line numbers

```cpp
 1  bool match(char open, char close) {
 2      return (open == '(' && close == ')') ||
 3             (open == '[' && close == ']') ||
 4             (open == '{' && close == '}');
 5  }
 6  
 7  bool isBalanced(const string& s) {
 8      stack<pair<char, int>> st;
 9      for (int i = 0; i < (int)s.size(); i++) {
10          char c = s[i];
11          if (c == '(' || c == '[' || c == '{') {
12              st.push({c, i});
13          } else if (c == ')' || c == ']' || c == '}') {
14              if (st.empty())
15                  return false;   // extra closing bracket
16              char top = st.top().first;
17              st.pop();
18              if (!match(top, c))
19                  return false;   // mismatch
20          } else {
21              // not a bracket: skip it
22          }
23      }
24      if (!st.empty())
25          return false;           // unclosed opening bracket
26      return true;
27  }
```

The solver exports these same lines, and the page highlights the line that is running.

## Which steps are recorded

| Character | Steps (code lines) |
| --- | --- |
| Opening bracket | read (10), push (12) |
| Closing bracket | read (10), empty check (14), pop (17), compare (18) |
| Closing bracket with an empty stack | read (10), empty check (14), return (15) |
| Closing bracket that does not match | read (10), empty check (14), pop (17), compare (18), return (19) |
| Anything else | read (10), skip (21) |
| End of input | final check (24), then return (25 or 26) |

The tests on lines 11 and 13 ("is it an opening bracket?", "is it a closing bracket?") are decided by the character just read, so the read step explains them instead of getting separate steps. The helper `match` (lines 1 to 5) is shown for completeness and is not highlighted.

## Results

| Input | Result |
| --- | --- |
| `({[]})` | Balanced |
| `([)]` | Mismatch. Error index 2, the wrong closing bracket. It also names the opener (`[` at 1) and the bracket that was expected (`]`) |
| `((())` | Unclosed. Error index 0, the innermost open bracket. All open brackets are listed |
| `())` | Extra closing bracket at index 2 |
| empty | Balanced |

The run stops at the first error. When several brackets are unclosed, the one reported is the most recently opened.

## Tests

- 42 solver tests: the cases from the master brief, emoji and other non-ASCII characters, more balanced and unbalanced inputs, exact line sequences, stack evolution for `({[]})`, snapshots, limits, descriptions.
- An exhaustive check of all 19,608 strings up to length 5 over `( ) [ ] { } a`: the answer matches an independent reference that deletes matched pairs repeatedly, and every step satisfies the invariants (stack size equals pushes minus pops, valid line, index inside the string, only the last step has a final status, the last step matches the result).
- 9 page tests (stepping, counters and code in sync, popped card, new input resets, jump to the end, examples, empty input, play and pause with timers, speed) and 7 component tests.
