import { createStep } from "@mastra/core/workflows";
import { operation_breakdown_schema, manufacturing_cost_output, shared_state_schema } from "../schemas";
import { FORM_PROCESS_CONFIG, OVERHEAD_RATE_PER_MACHINE_HOUR, LABOR_RATE_PER_PERSON_HOUR } from "../constants";

export const calculate_form_process = createStep({
  id: "calculate_form_process",
  inputSchema: operation_breakdown_schema,
  outputSchema: manufacturing_cost_output,
  stateSchema: shared_state_schema,
  execute: async ({ state }) => {
    const workflow_data = state.workflow_input!;
    const blender = state.blender!;
    const blender_options = state.blender_options!;

    const form = workflow_data.form;
    const config = form === "tablet" ? FORM_PROCESS_CONFIG.coating : FORM_PROCESS_CONFIG.encapsulation;
    const operation_name = form === "tablet" ? "Coating" : "Encapsulation";

    const { setup_hours, headcount } = config;
    const labor_hours = setup_hours * headcount;
    const overhead_cost = setup_hours * OVERHEAD_RATE_PER_MACHINE_HOUR;
    const labor_cost = labor_hours * LABOR_RATE_PER_PERSON_HOUR;
    const total_cost = overhead_cost + labor_cost;

    const form_result = {
      operation: operation_name,
      headcount,
      setup_hours,
      run_hours: 0,
      machine_hours: setup_hours,
      labor_hours,
      overhead_cost,
      labor_cost,
      total_cost,
    };

    const operations = [...(state.operations || []), form_result];

    const totals = operations.reduce(
      (acc, op) => ({
        machine_hours: acc.machine_hours + op.machine_hours,
        labor_hours: acc.labor_hours + op.labor_hours,
        overhead_cost: acc.overhead_cost + op.overhead_cost,
        labor_cost: acc.labor_cost + op.labor_cost,
        grand_total: acc.grand_total + op.total_cost,
      }),
      { machine_hours: 0, labor_hours: 0, overhead_cost: 0, labor_cost: 0, grand_total: 0 }
    );

    return {
      blender,
      blender_options,
      operations,
      totals,
    };
  },
});
