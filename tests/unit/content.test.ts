/* eslint-disable @typescript-eslint/no-explicit-any -- tests deliberately corrupt typed data */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { rawContent } from '@/content/data';
import { contentSchema } from '@/content/schema';
import { collectTodos } from '@/content/todo';

const clone = () => structuredClone(rawContent);

describe('content schema', () => {
  it('validates the seed data', () => {
    expect(content.projects.map((p) => p.id)).toContain('autoguard-loop');
  });

  it('shows AutoGuard-Loop as in progress', () => {
    const p = content.projects.find((x) => x.id === 'autoguard-loop');
    expect(p?.status).toBe('in-progress');
  });

  it('keeps visible TODO(Don) placeholders', () => {
    expect(collectTodos(content).length).toBeGreaterThan(0);
  });

  it('fails loudly on a missing field', () => {
    const bad = clone() as Record<string, any>;
    delete bad.projects[0].problem;
    expect(contentSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects empty strings, duplicate ids and unknown project references', () => {
    const empty = clone() as Record<string, any>;
    empty.projects[0].oneLine = '  ';
    expect(contentSchema.safeParse(empty).success).toBe(false);

    const dup = clone() as Record<string, any>;
    dup.projects[1].id = dup.projects[0].id;
    expect(contentSchema.safeParse(dup).success).toBe(false);

    const ref = clone() as Record<string, any>;
    ref.achievements[0].projectId = 'nope';
    expect(contentSchema.safeParse(ref).success).toBe(false);
  });

  it('does not allow a phone field on the profile', () => {
    const bad = clone() as Record<string, any>;
    bad.profile.phone = 'x';
    expect(contentSchema.safeParse(bad).success).toBe(false);
  });

  it('never invents story stages: none are defined yet', () => {
    expect(content.projects.every((p) => p.story === undefined)).toBe(true);
  });
});

describe('privacy', () => {
  const phoneLike = /\+?\d[\d\s-]{8,}\d/;

  it('has no phone-like number anywhere in the content', () => {
    expect(JSON.stringify(content)).not.toMatch(phoneLike);
  });

  it('has no phone-like number in the content source files', () => {
    const dir = join(process.cwd(), 'content');
    for (const f of readdirSync(dir).filter((n) => statSync(join(dir, n)).isFile() && n.endsWith('.ts'))) {
      expect(readFileSync(join(dir, f), 'utf8'), f).not.toMatch(phoneLike);
    }
  });
});
