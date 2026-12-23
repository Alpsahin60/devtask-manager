export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type SprintStatus = 'planned' | 'active' | 'completed' | 'cancelled';
export type RetroCategory = 'mad' | 'sad' | 'glad';

export interface User {
  id: string;
  name: string;
  email: string;
  isDemo?: boolean;
}

export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string | null;
}

export interface Sprint {
  _id: string;
  name: string;
  goal?: string;
  startDate: string;
  endDate: string;
  status: SprintStatus;
  reviewNotes?: string;
}

export interface SprintInput {
  name: string;
  goal?: string;
  startDate: string;
  endDate: string;
}

export interface SprintPatch extends Partial<SprintInput> {
  status?: SprintStatus;
  reviewNotes?: string;
}

export interface StandupEntry {
  _id: string;
  sprintId: string;
  date: string;
  yesterday?: string;
  today?: string;
  blockers?: string;
}

export interface StandupInput {
  date: string;
  yesterday: string;
  today: string;
  blockers: string;
}

export interface RetroItem {
  _id: string;
  sprintId: string;
  category: RetroCategory;
  content: string;
  createdAt: string;
}

export interface RetroInput {
  category: RetroCategory;
  content: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: { field: string; message: string }[];
}

/** Everything the workspace reads and writes. The demo swaps in its own version. */
export interface DataApi {
  tasks: {
    list(): Promise<Task[]>;
    create(input: TaskInput): Promise<Task>;
    update(id: string, patch: Partial<TaskInput>): Promise<Task>;
    remove(id: string): Promise<void>;
  };
  sprints: {
    list(): Promise<Sprint[]>;
    get(id: string): Promise<Sprint>;
    create(input: SprintInput): Promise<Sprint>;
    update(id: string, patch: SprintPatch): Promise<Sprint>;
    remove(id: string): Promise<void>;
  };
  standups: {
    list(sprintId: string): Promise<StandupEntry[]>;
    save(sprintId: string, input: StandupInput): Promise<StandupEntry>;
  };
  retro: {
    list(sprintId: string): Promise<RetroItem[]>;
    create(sprintId: string, input: RetroInput): Promise<RetroItem>;
    update(sprintId: string, id: string, patch: Partial<RetroInput>): Promise<RetroItem>;
    remove(sprintId: string, id: string): Promise<void>;
  };
}
