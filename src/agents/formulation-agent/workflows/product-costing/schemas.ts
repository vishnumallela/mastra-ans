import { z } from "zod";

export const workflow_input = z.object({
  raw_materials: z.array(
    z.object({
      id: z.string().optional().describe("Unique identifier for the raw material"),
      material_name: z.string().describe("Name of the raw material/ingredient"),
      cost_per_kg: z.number().describe("Cost per kilogram of the material in dollars"),
      density_g_per_ml: z.number().describe("Density of the material in grams per milliliter"),
      mass_per_unit_in_mg: z.number().describe("Mass of this material per single unit (tablet/capsule) in milligrams"),
      ingredient_overage_percent: z.number().optional().default(0).describe("Additional percentage to account for ingredient-level waste/loss"),
    })
  ).describe("List of raw materials with their costs, densities and quantities"),
  form: z.enum(["tablet", "capsule"]).describe("Product form - tablet or capsule"),
  units_per_finished_good: z.number().describe("Number of units per finished good (e.g., 100 tablets per bottle)"),
  finished_good_quantity: z.number().describe("Total number of finished goods to produce (e.g., 1000 bottles)"),
  freight_percent_on_raw_materials: z.number().optional().default(4).describe("Freight cost as percentage of raw material cost"),
  yield_loss_percent_on_raw_materials: z.number().optional().default(8).describe("Yield loss percentage for blend inefficiency"),
  product_overage_percent: z.number().optional().default(0).describe("Product-level overage percentage"),
});

export const product_analysis_output = z.object({
  per_unit: z.object({
    density_g_per_ml: z.number().describe("Weighted average density per single unit in g/mL"),
    mass_in_g: z.number().describe("Total mass of a single unit in grams"),
    volume_in_ml: z.number().describe("Total volume of a single unit in milliliters"),
  }).describe("Physical properties per single unit (tablet/capsule)"),
  per_finished_good: z.object({
    density_g_per_ml: z.number().describe("Weighted average density per finished good in g/mL"),
    mass_in_g: z.number().describe("Total mass per finished good in grams"),
    volume_in_ml: z.number().describe("Total volume per finished good in milliliters"),
  }).describe("Physical properties per finished good (e.g., per bottle)"),
  per_product: z.object({
    density_g_per_ml: z.number().describe("Weighted average density for entire product batch in g/mL"),
    mass_in_kg: z.number().describe("Total mass for entire product batch in kilograms"),
    volume_in_ml: z.number().describe("Total volume for entire product batch in milliliters"),
  }).describe("Physical properties for entire production batch"),
  material_breakdown: z.array(
    z.object({
      id: z.string().optional().describe("Unique identifier for the raw material"),
      material_name: z.string().describe("Name of the raw material"),
      mass_per_unit_g: z.number().describe("Mass of this material per single unit in grams"),
      volume_per_unit_ml: z.number().describe("Volume of this material per single unit in milliliters"),
      mass_per_finished_good_g: z.number().describe("Mass of this material per finished good in grams"),
      volume_per_finished_good_ml: z.number().describe("Volume of this material per finished good in milliliters"),
      mass_per_product_kg: z.number().describe("Total mass of this material for entire batch in kilograms"),
      volume_per_product_ml: z.number().describe("Total volume of this material for entire batch in milliliters"),
    })
  ).describe("Detailed breakdown of mass and volume per material"),
});

export const cost_analysis_output = z.object({
  ingredient_cost_breakdown: z.array(
    z.object({
      id: z.string().optional().describe("Unique identifier for the raw material"),
      material_name: z.string().describe("Name of the raw material"),
      required_mass_kg: z.number().describe("Total required mass including overage in kilograms"),
      total_cost_for_material: z.number().describe("Total cost for this material in dollars"),
      cost_per_unit: z.number().describe("Cost contribution per single unit in dollars"),
      cost_per_finished_good: z.number().describe("Cost contribution per finished good in dollars"),
    })
  ).describe("Cost breakdown per ingredient"),
  base_material_cost: z.number().describe("Sum of all ingredient costs before adjustments in dollars"),
  yield_loss_cost: z.number().describe("Cost added for yield/blend loss in dollars"),
  freight_cost: z.number().describe("Inbound freight cost in dollars"),
  product_overage_cost: z.number().describe("Product overage cost in dollars"),
  total_raw_material_cost: z.number().describe("Total raw material cost including all adjustments in dollars"),
  cost_per_unit: z.number().describe("Raw material cost per single unit in dollars"),
  cost_per_finished_good: z.number().describe("Raw material cost per finished good in dollars"),
});

export const blender_option_schema = z.object({
  blender_size_cu_ft: z.number().describe("Blender total capacity in cubic feet"),
  working_capacity_cu_ft: z.number().describe("Blender working capacity (accounting for fill fraction) in cubic feet"),
  batches: z.number().describe("Number of batches required with this blender"),
  fill_fraction: z.number().describe("Actual fill fraction (0-1) when using this blender"),
});

export const operation_breakdown_schema = z.object({
  operation: z.string().describe("Name of the manufacturing operation"),
  headcount: z.number().describe("Number of workers required for this operation"),
  setup_hours: z.number().describe("Setup time in hours"),
  run_hours: z.number().describe("Run time in hours"),
  machine_hours: z.number().describe("Total machine hours (setup + run)"),
  labor_hours: z.number().describe("Total labor hours (machine hours × headcount)"),
  overhead_cost: z.number().describe("Overhead cost in dollars (machine hours × overhead rate)"),
  labor_cost: z.number().describe("Labor cost in dollars (labor hours × labor rate)"),
  total_cost: z.number().describe("Total operation cost in dollars (overhead + labor)"),
});

export const manufacturing_cost_output = z.object({
  blender: z.object({
    blender_size_cu_ft: z.number().describe("Selected blender size in cubic feet"),
    batches: z.number().describe("Number of batches required"),
    required_volume_cu_ft: z.number().describe("Required product volume in cubic feet"),
    working_capacity_cu_ft: z.number().describe("Blender working capacity in cubic feet"),
    working_fill_fraction: z.number().describe("Working fill fraction (typically 0.8 or 1.0 for 300 cu ft)"),
  }).describe("Selected blender details"),
  blender_options: z.array(blender_option_schema).describe("All available blender options with their batch calculations"),
  operations: z.array(operation_breakdown_schema).describe("Breakdown of each manufacturing operation"),
  totals: z.object({
    machine_hours: z.number().describe("Total machine hours across all operations"),
    labor_hours: z.number().describe("Total labor hours across all operations"),
    overhead_cost: z.number().describe("Total overhead cost in dollars"),
    labor_cost: z.number().describe("Total labor cost in dollars"),
    grand_total: z.number().describe("Grand total manufacturing cost in dollars"),
  }).describe("Aggregated totals across all manufacturing operations"),
});

export const blender_output = z.object({
  blender_size_cu_ft: z.number().describe("Selected blender size in cubic feet"),
  batches: z.number().describe("Number of batches required"),
  required_volume_cu_ft: z.number().describe("Required product volume in cubic feet"),
  working_capacity_cu_ft: z.number().describe("Blender working capacity in cubic feet"),
  working_fill_fraction: z.number().describe("Working fill fraction (typically 0.8 or 1.0 for 300 cu ft)"),
});

export const shared_state_schema = z.object({
  workflow_input: workflow_input.optional().describe("Original workflow input data"),
  product_analysis: product_analysis_output.optional().describe("Product analysis results from analyze_product step"),
  cost_analysis: cost_analysis_output.optional().describe("Cost analysis results from calculate_material_cost step"),
  blender: blender_output.optional().describe("Selected blender from select_blender step"),
  blender_options: z.array(blender_option_schema).optional().describe("All blender options from select_blender step"),
  operations: z.array(operation_breakdown_schema).optional().describe("Manufacturing operations accumulated across steps"),
});

export type WorkflowInput = z.infer<typeof workflow_input>;
export type ProductAnalysisOutput = z.infer<typeof product_analysis_output>;
export type CostAnalysisOutput = z.infer<typeof cost_analysis_output>;
export type ManufacturingCostOutput = z.infer<typeof manufacturing_cost_output>;
export type SharedState = z.infer<typeof shared_state_schema>;
