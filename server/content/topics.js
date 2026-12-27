/**
 * The syllabus. `hours` is the study time from zero to interview-ready, `requires`
 * lists the topics to finish first, and `focus` is taught in this order.
 */
export const CATEGORIES = {
  dsa: 'Data structures and algorithms',
  core: 'Computer science core',
  dev: 'Development',
  aptitude: 'Aptitude',
};

const topic = (id, name, category, hours, requires, focus) => ({ id, name, category, hours, requires, focus });

export const TOPICS = [
  topic('arrays', 'Arrays and strings', 'dsa', 12, [], ['Traversal and in-place updates', 'Two pointers', 'Sliding window', 'Prefix sums and Kadane']),
  topic('sorting', 'Sorting and searching', 'dsa', 9, ['arrays'], ['Merge sort and quicksort', 'Binary search on arrays', 'Binary search on the answer', 'Stability and complexity']),
  topic('hashing', 'Hashing', 'dsa', 6, ['arrays'], ['Hash tables and collisions', 'Frequency counting', 'Prefix sum with a map', 'Designing good keys']),
  topic('linked-lists', 'Linked lists', 'dsa', 7, ['arrays'], ['Reversal patterns', 'Fast and slow pointers', 'Merging lists', 'Doubly linked lists and LRU']),
  topic('stacks-queues', 'Stacks and queues', 'dsa', 7, ['arrays'], ['Stack and queue basics', 'Monotonic stack', 'Expression evaluation', 'Deque and sliding maximum']),
  topic('recursion', 'Recursion and backtracking', 'dsa', 9, ['arrays'], ['Recursion trees', 'Subsets and permutations', 'Pruning', 'Grid and board search']),
  topic('trees', 'Trees and binary search trees', 'dsa', 12, ['recursion', 'stacks-queues'], ['Traversals', 'Height, diameter and path sums', 'BST operations', 'Lowest common ancestor']),
  topic('heaps', 'Heaps and greedy', 'dsa', 8, ['trees', 'sorting'], ['Binary heap operations', 'Top K problems', 'Interval scheduling', 'Two-heap median']),
  topic('graphs', 'Graphs', 'dsa', 14, ['trees', 'hashing'], ['BFS and DFS', 'Topological sort', 'Shortest paths', 'Union find and spanning trees']),
  topic('dp', 'Dynamic programming', 'dsa', 16, ['recursion'], ['Memoisation and tabulation', 'Knapsack family', 'Sequence problems', 'Grid and interval DP']),
  topic('oop', 'Object-oriented programming', 'core', 7, [], ['The four pillars', 'Overloading and overriding', 'Interfaces and abstract classes', 'SOLID principles']),
  topic('dbms', 'Database systems', 'core', 9, [], ['Keys and relationships', 'Normal forms', 'Transactions and ACID', 'Indexes and isolation levels']),
  topic('sql', 'SQL', 'core', 8, ['dbms'], ['Filtering and grouping', 'Joins', 'Subqueries and CTEs', 'Window functions']),
  topic('os', 'Operating systems', 'core', 10, [], ['Processes and threads', 'CPU scheduling', 'Synchronisation and deadlock', 'Paging and virtual memory']),
  topic('networks', 'Computer networks', 'core', 9, [], ['OSI and TCP/IP layers', 'TCP and UDP', 'IP addressing and subnets', 'DNS, HTTP and TLS']),
  topic('git', 'Git and collaboration', 'dev', 3, [], ['Commits and history', 'Branching and merging', 'Rebase and reset', 'Pull requests and conflicts']),
  topic('html-css', 'HTML and CSS', 'dev', 7, [], ['Semantic HTML', 'Box model and cascade', 'Flexbox and grid', 'Responsive layout']),
  topic('javascript', 'JavaScript', 'dev', 12, [], ['Types, scope and closures', 'Prototypes and this', 'Promises and async/await', 'DOM and events']),
  topic('nodejs', 'Node.js and web APIs', 'dev', 11, ['javascript'], ['Event loop and streams', 'REST design', 'Authentication', 'Error handling and testing']),
  topic('system-design', 'System design basics', 'dev', 12, ['dbms', 'networks'], ['Scaling and load balancing', 'Caching', 'Replication and sharding', 'Queues and trade-offs']),
  topic('quant', 'Quantitative aptitude', 'aptitude', 12, [], ['Percentages, profit and ratio', 'Time, speed and work', 'Permutation and probability', 'Number systems']),
  topic('logical', 'Logical reasoning', 'aptitude', 8, [], ['Series and coding', 'Arrangements', 'Syllogisms', 'Blood relations and directions']),
  topic('verbal', 'Verbal ability', 'aptitude', 6, [], ['Grammar and error spotting', 'Vocabulary in context', 'Sentence order', 'Reading comprehension']),
];

export const TOPIC_BY_ID = new Map(TOPICS.map((item) => [item.id, item]));
