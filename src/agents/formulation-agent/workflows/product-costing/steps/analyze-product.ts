import { createStep } from "@mastra/core/workflows";
import { workflow_input, product_analysis_output, shared_state_schema } from "../schemas";

export const analyze_product = createStep({
  id: "analyze_product",
  inputSchema: workflow_input,
  outputSchema: product_analysis_output,
  stateSchema: shared_state_schema,
  execute: async ({ inputData, state, setState }) => {
    const { raw_materials, units_per_finished_good, finished_good_quantity } = inputData;

    let total_mass_per_unit_g = 0;
    let total_volume_per_unit_ml = 0;

    const material_breakdown = raw_materials.map((material) => {
      const mass_per_unit_g = material.mass_per_unit_in_mg / 1000;
      const volume_per_unit_ml = mass_per_unit_g / material.density_g_per_ml;
      const mass_per_finished_good_g = mass_per_unit_g * units_per_finished_good;
      const volume_per_finished_good_ml = volume_per_unit_ml * units_per_finished_good;
      const mass_per_product_kg = (mass_per_finished_good_g * finished_good_quantity) / 1000;
      const volume_per_product_ml = volume_per_finished_good_ml * finished_good_quantity;

      total_mass_per_unit_g += mass_per_unit_g;
      total_volume_per_unit_ml += volume_per_unit_ml;

      return {
        ...(material.id && { id: material.id }),
        material_name: material.material_name,
        mass_per_unit_g,
        volume_per_unit_ml,
        mass_per_finished_good_g,
        volume_per_finished_good_ml,
        mass_per_product_kg,
        volume_per_product_ml,
      };
    });

    const density_g_per_ml = total_volume_per_unit_ml > 0 ? total_mass_per_unit_g / total_volume_per_unit_ml : 0;
    const mass_per_finished_good_g = total_mass_per_unit_g * units_per_finished_good;
    const volume_per_finished_good_ml = total_volume_per_unit_ml * units_per_finished_good;
    const mass_per_product_kg = (mass_per_finished_good_g * finished_good_quantity) / 1000;
    const volume_per_product_ml = volume_per_finished_good_ml * finished_good_quantity;

    const result = {
      per_unit: { density_g_per_ml, mass_in_g: total_mass_per_unit_g, volume_in_ml: total_volume_per_unit_ml },
      per_finished_good: { density_g_per_ml, mass_in_g: mass_per_finished_good_g, volume_in_ml: volume_per_finished_good_ml },
      per_product: { density_g_per_ml, mass_in_kg: mass_per_product_kg, volume_in_ml: volume_per_product_ml },
      material_breakdown,
    };

    setState({ ...state, workflow_input: inputData, product_analysis: result });

    return result;
  },
});

