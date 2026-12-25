/** Tasks for a scheduler, and the state that `Scheduler.tla` gives them. */
import {world} from '../../src/World.ts';

export type Kind = 'plain' | 'yields' | 'throws' | 'spawns' | 'defers' | 'cancels' | 'slow';
/** The priority, and how long a task of that priority waits before it expires. */
export type Priority = 1 | 2 | 3 | 4 | 5;

const waits: Readonly<Record<Priority, number>> = {1: -1, 2: 250, 3: 5000, 4: 10000, 5: 1073741823};

interface SchedulerTask {
  readonly callback: unknown;
  readonly priorityLevel: Priority;
  readonly startTime: number;
  readonly expirationTime: number;
  readonly sortIndex: number;
}

export interface SchedulerModule {
  readonly unstable_scheduleCallback: (
    priority: any,
    callback: (isLate: boolean) => any,
    options?: {delay: number},
  ) => any;
  readonly unstable_cancelCallback: (task: any) => void;
  readonly unstable_getCurrentPriorityLevel: () => number;
}

interface Task {
  readonly node: SchedulerTask;
  readonly priority: Priority;
  readonly start: number;
  kind: Kind;
}

export class Tasks {
  tasks: Array<Task> = [];
  ran: Array<{id: number; late: boolean; at: number}> = [];
  hasWrongPriority = false;
  scheduler: SchedulerModule;

  constructor(scheduler: SchedulerModule) {
    this.scheduler = scheduler;
  }

  add(priority: Priority, delay: number, kind: Kind): void {
    const id = this.tasks.length + 1;
    const start = world.now + delay;
    const node = this.scheduler.unstable_scheduleCallback(
      priority,
      isLate => this.call(id, isLate),
      delay === 0 ? undefined : {delay},
    );
    this.tasks.push({node, priority, start, kind});
  }

  call(id: number, late: boolean): unknown {
    const task = this.tasks[id - 1];
    this.ran.push({id, late, at: world.now});
    if (this.scheduler.unstable_getCurrentPriorityLevel() !== task.priority) {
      this.hasWrongPriority = true;
    }
    switch (task.kind) {
      case 'yields':
        task.kind = 'plain';
        return (isLate: boolean) => this.call(id, isLate);
      case 'throws':
        throw new Error('A task throws');
      case 'spawns':
        this.add(1, 0, 'plain');
        return;
      case 'defers':
        this.add(1, 10, 'plain');
        return;
      case 'cancels':
        this.cancelNewest();
        return;
      case 'slow':
        world.advance(300);
        return;
    }
  }

  cancelNewest(): void {
    for (let index = this.tasks.length - 1; index >= 0; index--) {
      if (this.isLive(index)) return this.cancel(index);
    }
  }

  cancel(index: number): void {
    this.scheduler.unstable_cancelCallback(this.tasks[index].node);
  }

  isLive(index: number): boolean {
    return index < this.tasks.length && this.tasks[index].node.callback !== null;
  }

  get isDone(): boolean {
    return this.tasks.every((_, index) => !this.isLive(index));
  }

  /** The variable of `Scheduler.tla`. A task sorts by its start while it is delayed. */
  state(loop: boolean, alarms: Array<number>) {
    const live = this.tasks.map((_, index) => index + 1).filter(id => this.isLive(id - 1));
    const isDelayed = (id: number) => {
      const {node} = this.tasks[id - 1];
      return node.sortIndex === node.startTime;
    };
    return {
      now: world.now,
      tasks: this.tasks.map(({start, priority, kind}) => ({
        start,
        expiry: start + waits[priority],
        kind,
      })),
      ready: new Set(live.filter(id => !isDelayed(id))),
      delayed: new Set(live.filter(isDelayed)),
      ran: this.ran.map(run => ({...run})),
      loop,
      alarms: new Set(alarms),
    };
  }
}
