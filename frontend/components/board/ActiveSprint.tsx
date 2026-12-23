import Link from 'next/link';
import type { Sprint, Task } from '@/types';
import { SprintStrip, type DayMark } from '@/components/sprint/SprintStrip';
import { dayOf, sprintProgress, type Day } from '@/lib/dates';
import { isOverdue } from '@/lib/tasks';

interface ActiveSprintProps {
  sprint: Sprint;
  tasks: Task[];
  today: Day;
}

const dueMarks = (tasks: Task[], today: Day): Map<Day, DayMark> => {
  const marks = new Map<Day, DayMark>();
  for (const task of tasks) {
    if (!task.deadline || task.status === 'done') continue;
    const day = dayOf(task.deadline);
    const count = (marks.get(day)?.count ?? 0) + 1;
    marks.set(day, { count, isLate: isOverdue(task, today), text: `${count} fällig` });
  }
  return marks;
};

export const ActiveSprint = ({ sprint, tasks, today }: ActiveSprintProps) => {
  const start = dayOf(sprint.startDate);
  const end = dayOf(sprint.endDate);
  const { text } = sprintProgress(start, end, today);

  return (
    <section aria-label="Laufender Sprint">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-4">
        <h2 className="text-lg font-bold">
          <Link
            href={`/dashboard/scrum/${sprint._id}`}
            className="underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent"
          >
            {sprint.name}
          </Link>
        </h2>
        <p className="text-muted">{text}</p>
      </div>
      <div className="hidden sm:block">
        <SprintStrip
          start={start}
          end={end}
          today={today}
          marks={dueMarks(tasks, today)}
          legend="Aufgabe fällig"
        />
      </div>
    </section>
  );
};
