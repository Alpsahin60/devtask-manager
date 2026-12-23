import { z } from 'zod';

// Single source of truth for task request bodies.
// Routes apply these via the validate middleware; controllers consume
// the inferred types and trust the already-validated req.body shape.

const taskFields = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().max(500),
  status: z.enum(['todo', 'in-progress', 'done']),
  priority: z.enum(['low', 'medium', 'high']),
  deadline: z.string().datetime({ offset: true }),
});

export const createTaskSchema = taskFields.extend({
  description: taskFields.shape.description.optional(),
  status: taskFields.shape.status.default('todo'),
  priority: taskFields.shape.priority.default('medium'),
  deadline: taskFields.shape.deadline.optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

// Built from the plain fields: defaults would otherwise overwrite values the
// client did not send, e.g. the priority when a card is only moved.
// null removes the deadline.
export const updateTaskSchema = taskFields.partial().extend({
  deadline: taskFields.shape.deadline.nullable().optional(),
});
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

// Restricts the list filters to known values, so query operators such as
// ?status[$ne]=done never reach the database.
export const taskListQuerySchema = z.object({
  status: z.enum(['todo', 'in-progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});
export type TaskListQueryInput = z.infer<typeof taskListQuerySchema>;
