# How the algorithms work

All three live in `server/engine/` as pure functions: no database, no clock, no HTTP.

## 1. Mastery (`mastery.js`)

**Why not a percentage of right answers?** It treats an easy question like a hard one, and one lucky answer like twenty good ones.

Ability θ and question difficulty b share one scale, as in item response theory. Easy, medium and hard sit at −1.0, 0.2 and 1.4. The chance of a right answer, with four options to guess from, is

```
P = 0.25 + 0.75 × sigmoid(θ − b)
```

After each answer, ability moves by the surprise, as in an Elo rating:

```
θ ← θ + K × (result − P)        K = max(0.35, 1.3 / (1 + 0.12 × answers so far))
```

A right answer to a hard question is a large surprise and moves θ a lot. K shrinks with evidence, so early results settle quickly and later ones refine.

**Mastery** is `sigmoid(θ − 0.6)`: the chance of knowing an interview-level question, without the guess.

**Worked example.** A new student has θ = −0.8 and answers a medium question correctly. P = 0.25 + 0.75 × sigmoid(−1.0) = 0.452. K = 1.3, so θ becomes −0.8 + 1.3 × 0.548 = −0.087, and mastery is sigmoid(−0.687) = 33%.

**Forgetting.** Mastery is multiplied by

```
retention = 0.6 + 0.4 × 2^(−days / half-life)      half-life = 30 × (1 + 0.1 × min(answers, 20)) days
```

Practice resets the days but does not raise ability, because it is self-reported.

**Readiness** is the weighted average over the role's topics of `min(1, mastery / target)`. The cap means that being excellent at arrays cannot hide a gap in SQL.

## 2. Choosing the next question (`adaptive.js`)

1. Take the topic asked least in this assessment. Ties go to the topic with the least evidence.
2. Within it, take the question whose difficulty is closest to the current θ, since an even contest is the most informative. Questions among the user's last 40 pay a penalty, and a little noise varies the order.

θ is recomputed from the answers after each question. Stored ratings change only when the assessment ends.

## 3. Roadmap (`roadmap.js`)

**Input:** syllabus, role weights and target, mastery, weeks left, weekly minutes, and study already ticked off.

1. **Effort and priority.** For each topic below target, `gap = (target − mastery) / target`, `effort = full hours × gap`, and `priority = weight × gap × (1 + 0.15 × topics it unlocks)`. Study done since the last assessment reduces effort by up to 80%.
2. **Selection.** 15% of each week is held back for reviews. The rest is filled greedily by priority per minute, as in fractional knapsack. A topic is always priced together with its missing prerequisites, so graphs brings trees with it. What does not fit is listed as deferred.
3. **Scheduling.** A priority-driven topological sort, a variant of Kahn's algorithm. Topics whose prerequisites are finished are ready. Up to three run side by side, from different subjects where possible. The scheduler first spreads work evenly to the target date and uses the full weekly budget only if it must.
4. **Repair.** If sessions do not pack into the weeks, the least valuable unfinished topic is dropped with its dependents, and the schedule is rebuilt.
5. **Reviews.** Finished topics return after 1 and 3 weeks, and a mixed mock is added every second week and in the last week, where the budget allows.

The tests check these properties for 125 combinations of role, weeks and hours: no week exceeds its budget, prerequisites always finish first, and every topic is planned, deferred or on target exactly once.

**Cost.** With T topics, selection takes at most T rounds over T candidates with bundles of at most T, so O(T³). T is 23, and a plan takes a few milliseconds.

**Known trade-off.** Greedy selection is not guaranteed to be optimal. An exact method would need precedence-constrained knapsack, which is NP-hard, and the inputs are estimates anyway.
