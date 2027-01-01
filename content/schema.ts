import { z } from 'zod';

/** Non-empty text. A `TODO(Don): ...` placeholder counts as text, an empty string does not. */
const text = z.string().trim().min(1);
const url = z.url();
/** Either a real URL or a visible TODO placeholder. */
const urlOrTodo = z.union([url, text.refine((s) => s.startsWith('TODO(Don)'), 'must be a URL or a TODO(Don) placeholder')]);

/** `confirmed: false` means carried over from the v1 site and not yet approved by Don. */
const confirmed = z.boolean();

export const districtSchema = z.enum(['cloud', 'arcade', 'stadium']);
export const stageSchema = z.enum(['commit', 'build', 'test', 'deploy', 'production']);

export const projectSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name: text,
    district: districtSchema,
    status: z.enum(['done', 'in-progress']),
    context: text.optional(), // e.g. "Final year project"
    period: text.optional(),
    oneLine: text,
    problem: text,
    myRole: text,
    highlights: z.array(text).min(1),
    tech: z.array(text).min(1),
    links: z
      .object({ repo: urlOrTodo.optional(), live: urlOrTodo.optional(), playable: urlOrTodo.optional(), video: urlOrTodo.optional() })
      .strict(),
    credits: z.array(text).optional(),
    // Only stages the project data really defines. Never invent one.
    story: z.array(z.object({ stage: stageSchema, text }).strict()).optional(),
    hackathon: z.object({ event: text, placement: text.optional(), date: text }).strict().optional(),
    images: z.array(text).optional(),
    confirmed,
  })
  .strict();

export const profileSchema = z
  .object({
    name: text,
    role: text,
    summary: text,
    location: text,
    email: z.email(),
    links: z.object({ github: url, linkedin: url, live: url.optional() }).strict(),
    resume: z.object({ path: text, note: text.optional() }).strict(),
    confirmed,
    // No phone field on purpose: .strict() makes adding one fail the build.
  })
  .strict();

export const skillGroupSchema = z.object({ category: text, skills: z.array(text).min(1) }).strict();
export const skillsSchema = z.object({ groups: z.array(skillGroupSchema).min(1), confirmed }).strict();

export const educationSchema = z
  .object({ id: text, institution: text, degree: text, period: text, location: text, detail: text.optional(), confirmed })
  .strict();

export const achievementSchema = z
  .object({ id: text, title: text, org: text, date: text, detail: text.optional(), projectId: text.optional(), confirmed })
  .strict();

/** Districts or sections that still wait for content from Don. Shown in the preview page. */
export const pendingSchema = z.object({ id: text, area: text, what: text }).strict();

export const contentSchema = z
  .object({
    profile: profileSchema,
    skills: skillsSchema,
    projects: z.array(projectSchema).min(1),
    education: z.array(educationSchema).min(1),
    achievements: z.array(achievementSchema),
    pending: z.array(pendingSchema),
  })
  .strict()
  .superRefine((c, ctx) => {
    const ids = c.projects.map((p) => p.id);
    ids.forEach((id, i) => {
      if (ids.indexOf(id) !== i) ctx.addIssue({ code: 'custom', message: `duplicate project id "${id}"`, path: ['projects', i, 'id'] });
    });
    c.achievements.forEach((a, i) => {
      if (a.projectId && !ids.includes(a.projectId)) {
        ctx.addIssue({ code: 'custom', message: `unknown projectId "${a.projectId}"`, path: ['achievements', i, 'projectId'] });
      }
    });
  });

export type Project = z.infer<typeof projectSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type Content = z.infer<typeof contentSchema>;
