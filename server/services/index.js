import { createUserService } from './users.js';
import { createSkillService } from './skills.js';
import { createAssessmentService } from './assessments.js';
import { createRoadmapService } from './roadmaps.js';
import { createJournalService } from './journal.js';
import { createInsightService } from './insights.js';

/** Wires the services together. Tests and the sample account pass their own clock. */
export function createServices({ db, config, clock = { now: () => Date.now() }, random }) {
  const skills = createSkillService({ db, clock });
  return {
    clock,
    skills,
    users: createUserService({ db, clock, config }),
    assessments: createAssessmentService({ db, clock, skills, random }),
    roadmaps: createRoadmapService({ db, clock, skills }),
    journal: createJournalService({ db, clock }),
    insights: createInsightService({ db, clock }),
  };
}
