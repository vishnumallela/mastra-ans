export const LITERS_PER_CUBIC_FOOT = 28.316846592;
export const FIXED_BLENDER_SIZES_CUFT = [5, 12.5, 60, 150, 300];
export const WORKING_FILL_FRACTION = 0.8;
export const OVERHEAD_RATE_PER_MACHINE_HOUR = 205;
export const LABOR_RATE_PER_PERSON_HOUR = 40;

export const WEIGH_UP_CONFIG = {
  setup_hours: 0.75,
  headcount: 2,
  run_rates: [
    { low: 1, high: 5, rate: 1 },
    { low: 6, high: 10, rate: 1.25 },
    { low: 11, high: 15, rate: 2.04 },
    { low: 16, high: 20, rate: 2.83 },
    { low: 21, high: 25, rate: 3.165 },
    { low: 26, high: 30, rate: 3.5 },
    { low: 31, high: 35, rate: 4.25 },
    { low: 36, high: 40, rate: 5 },
    { low: 41, high: 45, rate: 5.125 },
    { low: 46, high: 50, rate: 5.25 },
    { low: 51, high: 55, rate: 6 },
    { low: 56, high: 60, rate: 6.5 },
    { low: 61, high: 65, rate: 7 },
    { low: 66, high: Infinity, rate: 7.5 },
  ],
};

export const MIXING_CONFIG = {
  setup_hours: 2.75,
  headcount: 2,
  run_rates: [
    { low: 1, high: 5, rate: 2.25 },
    { low: 6, high: 10, rate: 2.625 },
    { low: 11, high: 15, rate: 3 },
    { low: 16, high: 20, rate: 3.5 },
    { low: 21, high: 25, rate: 4 },
    { low: 26, high: 30, rate: 4.125 },
    { low: 31, high: 35, rate: 4.25 },
    { low: 36, high: 40, rate: 4.325 },
    { low: 41, high: 45, rate: 4.4 },
    { low: 46, high: 50, rate: 4.45 },
    { low: 51, high: 55, rate: 4.5 },
    { low: 56, high: 60, rate: 4.75 },
    { low: 61, high: 65, rate: 5 },
    { low: 66, high: Infinity, rate: 5.25 },
  ],
};

export const FORM_PROCESS_CONFIG = {
  coating: { setup_hours: 0.75, headcount: 1 },
  encapsulation: { setup_hours: 0.75, headcount: 1 },
};

export const get_run_rate = (config: typeof WEIGH_UP_CONFIG, rm_lines: number): number => {
  const match = config.run_rates.find((r) => rm_lines >= r.low && rm_lines <= r.high);
  return match ? match.rate : config.run_rates[config.run_rates.length - 1]!.rate;
};
