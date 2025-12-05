import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { cost_analysis_output, blender_output, blender_option_schema, shared_state_schema } from "../schemas";
import { LITERS_PER_CUBIC_FOOT, FIXED_BLENDER_SIZES_CUFT, WORKING_FILL_FRACTION } from "../constants";

export const select_blender = createStep({
  id: "select_blender",
  inputSchema: cost_analysis_output,
  outputSchema: z.object({ blender: blender_output, blender_options: z.array(blender_option_schema) }),
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const product_analysis_data = state.product_analysis!;

    const total_mass_kg = product_analysis_data.per_product.mass_in_kg;
    const bulk_density_kg_per_l = product_analysis_data.per_unit.density_g_per_ml;

    const required_volume_liters = total_mass_kg / bulk_density_kg_per_l;
    const required_volume_cu_ft = required_volume_liters / LITERS_PER_CUBIC_FOOT;

    const blender_options = FIXED_BLENDER_SIZES_CUFT.map((size) => {
      const working_fill = size === 300 ? 1.0 : WORKING_FILL_FRACTION;
      const working_capacity = size * working_fill;
      const batches = Math.max(1, Math.ceil(required_volume_cu_ft / working_capacity));
      const fill_fraction = Math.min(1, required_volume_cu_ft / (batches * working_capacity));
      return {
        blender_size_cu_ft: size,
        working_capacity_cu_ft: working_capacity,
        batches,
        fill_fraction,
      };
    });

    const sorted = blender_options.slice().sort((a, b) => {
      if (a.batches !== b.batches) return a.batches - b.batches;
      const a_delta = Math.abs(1 - a.fill_fraction);
      const b_delta = Math.abs(1 - b.fill_fraction);
      if (a_delta !== b_delta) return a_delta - b_delta;
      return a.blender_size_cu_ft - b.blender_size_cu_ft;
    });
    const selected = sorted[0]!;

    const blender = {
      blender_size_cu_ft: selected.blender_size_cu_ft,
      batches: selected.batches,
      required_volume_cu_ft,
      working_capacity_cu_ft: selected.working_capacity_cu_ft,
      working_fill_fraction: selected.working_capacity_cu_ft / selected.blender_size_cu_ft,
    };

    setState({ ...state, blender, blender_options, operations: [] });

    return { blender, blender_options };
  },
});
