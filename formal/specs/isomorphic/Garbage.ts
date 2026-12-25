/** A `FinalizationRegistry` whose collector the model runs. Import it before React. */
interface Registration {
  readonly lifetime: object;
  readonly run: () => void;
}

export const garbage = {
  registrations: [] as Array<Registration>,

  /** The object is garbage, so its callbacks run. */
  collect(lifetime: object): void {
    const dead = garbage.registrations.filter(item => item.lifetime === lifetime);
    garbage.registrations = garbage.registrations.filter(item => item.lifetime !== lifetime);
    for (const item of dead) item.run();
  },
};

class ModelRegistry {
  callback: (value: unknown) => void;

  constructor(callback: (value: unknown) => void) {
    this.callback = callback;
  }

  register(lifetime: object, value: unknown): void {
    garbage.registrations.push({lifetime, run: () => this.callback(value)});
  }
}

(globalThis as any).FinalizationRegistry = ModelRegistry;
