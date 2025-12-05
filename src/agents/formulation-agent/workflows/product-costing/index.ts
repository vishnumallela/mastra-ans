import { createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import {
  workflow_input,
  product_analysis_output,
  cost_analysis_output,
  manufacturing_cost_output,
  shared_state_schema,
} from "./schemas";
import { analyze_product } from "./steps/analyze-product";
import { calculate_material_cost } from "./steps/calculate-material-cost";
import { select_blender } from "./steps/select-blender";
import { calculate_weigh_up } from "./steps/calculate-weigh-up";
import { calculate_mixing } from "./steps/calculate-mixing";
import { calculate_form_process } from "./steps/calculate-form-process";

export const product_costing_workflow = createWorkflow({
  id: "product_costing_workflow",
  inputSchema: workflow_input,
  outputSchema: z.object({
    product_analysis: product_analysis_output,
    cost_analysis: cost_analysis_output,
    manufacturing_cost: manufacturing_cost_output,
  }),
  stateSchema: shared_state_schema,
})
  .then(analyze_product)
  .then(calculate_material_cost)
  .then(select_blender)
  .then(calculate_weigh_up)
  .then(calculate_mixing)
  .then(calculate_form_process)
  .commit();

export {
  workflow_input,
  product_analysis_output,
  cost_analysis_output,
  manufacturing_cost_output,
  shared_state_schema,
} from "./schemas";
