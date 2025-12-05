import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { blender_output, blender_option_schema, operation_breakdown_schema, shared_state_schema } from "../schemas";
import { WEIGH_UP_CONFIG, OVERHEAD_RATE_PER_MACHINE_HOUR, LABOR_RATE_PER_PERSON_HOUR, get_run_rate } from "../constants";

export const calculate_weigh_up = createStep({
  id: "calculate_weigh_up",
  inputSchema: z.object({ blender: blender_output, blender_options: z.array(blender_option_schema) }),
  outputSchema: operation_breakdown_schema,
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const workflow_data = state.workflow_input!;
    const blender = state.blender!;

    const rm_lines = workflow_data.raw_materials.length;
    const batches = blender.batches;

    const { setup_hours: setup_base, headcount } = WEIGH_UP_CONFIG;
    const run_rate = get_run_rate(WEIGH_UP_CONFIG, rm_lines);

    const setup_hours = setup_base + (batches - 1) * (setup_base / 2);
    const run_hours = run_rate * batches;
    const machine_hours = setup_hours + run_hours;
    const labor_hours = headcount * machine_hours;
    const overhead_cost = machine_hours * OVERHEAD_RATE_PER_MACHINE_HOUR;
    const labor_cost = labor_hours * LABOR_RATE_PER_PERSON_HOUR;
    const total_cost = overhead_cost + labor_cost;

    const result = {
      operation: "Weigh-Up",
      headcount,
      setup_hours,
      run_hours,
      machine_hours,
      labor_hours,
      overhead_cost,
      labor_cost,
      total_cost,
    };

    setState({ ...state, operations: [...(state.operations || []), result] });

    return result;
  },
});
