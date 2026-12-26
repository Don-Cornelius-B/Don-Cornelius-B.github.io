import { content } from '../content/index.ts';
import { collectTodos, collectUnconfirmed } from '../content/todo.ts';

const todos = collectTodos(content);
const unconfirmed = collectUnconfirmed(content);

console.log(`Content is valid. ${content.projects.length} projects, ${content.achievements.length} achievements.`);
console.log(`\n${todos.length} TODO(Don) placeholders:`);
for (const t of todos) console.log(`  ${t.path}: ${t.text}`);
console.log(`\n${unconfirmed.length} records carried over from v1 and not yet confirmed:`);
for (const p of unconfirmed) console.log(`  ${p}`);
