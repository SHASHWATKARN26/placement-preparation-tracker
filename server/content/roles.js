/**
 * What each kind of role tests. `weights` runs from 1 (sometimes asked) to 5 (always
 * asked); `target` is the mastery that counts as ready. The numbers are editorial
 * judgements, not measured data: adjust them to your own campus.
 */
export const ROLES = [
  {
    id: 'sde', name: 'Software engineer', target: 0.7,
    weights: {
      arrays: 5, sorting: 4, hashing: 4, 'linked-lists': 3, 'stacks-queues': 4, recursion: 3, trees: 5, heaps: 3, graphs: 4, dp: 4,
      oop: 3, dbms: 3, sql: 2, os: 3, networks: 2, git: 1, 'system-design': 2, quant: 2, logical: 2, verbal: 1,
    },
  },
  {
    id: 'frontend', name: 'Frontend developer', target: 0.7,
    weights: {
      arrays: 4, sorting: 2, hashing: 3, 'stacks-queues': 2, recursion: 2, trees: 3, oop: 2, networks: 3, git: 2,
      'html-css': 5, javascript: 5, nodejs: 2, quant: 2, logical: 2, verbal: 1,
    },
  },
  {
    id: 'backend', name: 'Backend developer', target: 0.7,
    weights: {
      arrays: 4, sorting: 3, hashing: 4, 'linked-lists': 2, 'stacks-queues': 3, recursion: 2, trees: 3, graphs: 2, oop: 4, dbms: 5, sql: 5,
      os: 3, networks: 4, git: 2, javascript: 3, nodejs: 5, 'system-design': 4, quant: 1, logical: 2, verbal: 1,
    },
  },
  {
    id: 'data', name: 'Data analyst', target: 0.68,
    weights: { arrays: 2, sorting: 2, hashing: 2, dbms: 4, sql: 5, git: 1, quant: 5, logical: 4, verbal: 3 },
  },
  {
    id: 'service', name: 'Graduate engineer trainee', target: 0.62,
    weights: {
      arrays: 4, sorting: 3, hashing: 2, 'linked-lists': 2, 'stacks-queues': 2, recursion: 2, oop: 4, dbms: 4, sql: 4, os: 3, networks: 3,
      git: 1, 'html-css': 1, javascript: 1, quant: 5, logical: 5, verbal: 5,
    },
  },
];

export const ROLE_BY_ID = new Map(ROLES.map((role) => [role.id, role]));
