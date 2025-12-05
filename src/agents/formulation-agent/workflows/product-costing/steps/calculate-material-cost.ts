import { createStep } from "@mastra/core/workflows";
import { product_analysis_output, cost_analysis_output, shared_state_schema } from "../schemas";

export const calculate_material_cost = createStep({
  id: "calculate_material_cost",
  inputSchema: product_analysis_output,
  outputSchema: cost_analysis_output,
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const workflow_data = state.workflow_input!;
    const {
      raw_materials,
      units_per_finished_good,
      finished_good_quantity,
      freight_percent_on_raw_materials,
      yield_loss_percent_on_raw_materials,
      product_overage_percent,
    } = workflow_data;

    const total_units = units_per_finished_good * finished_good_quantity;

    const ingredient_cost_breakdown = raw_materials.map((material) => {
      const { id, material_name, cost_per_kg, mass_per_unit_in_mg, ingredient_overage_percent } = material;

      const required_mass_mg = mass_per_unit_in_mg * total_units * (1 + ingredient_overage_percent / 100);
      const required_mass_kg = required_mass_mg / 1_000_000;
      const total_cost_for_material = required_mass_kg * cost_per_kg;
      const cost_per_unit = total_cost_for_material / total_units;
      const cost_per_finished_good = total_cost_for_material / finished_good_quantity;

      return {
        ...(id && { id }),
        material_name,
        required_mass_kg,
        total_cost_for_material,
        cost_per_unit,
        cost_per_finished_good,
      };
    });

    const base_material_cost = ingredient_cost_breakdown.reduce((sum, m) => sum + m.total_cost_for_material, 0);
    const yield_loss_cost = (yield_loss_percent_on_raw_materials / 100) * base_material_cost;
    const freight_cost = (freight_percent_on_raw_materials / 100) * base_material_cost;
    const product_overage_cost = (product_overage_percent / 100) * base_material_cost;
    const total_raw_material_cost = base_material_cost + yield_loss_cost + freight_cost + product_overage_cost;
    const cost_per_unit = total_raw_material_cost / total_units;
    const cost_per_finished_good = total_raw_material_cost / finished_good_quantity;

    const result = {
      ingredient_cost_breakdown,
      base_material_cost,
      yield_loss_cost,
      freight_cost,
      product_overage_cost,
      total_raw_material_cost,
      cost_per_unit,
      cost_per_finished_good,
    };

    setState({ ...state, cost_analysis: result });

    return result;
  },
});
