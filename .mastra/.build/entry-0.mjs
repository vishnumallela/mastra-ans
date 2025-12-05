import { Mastra } from '@mastra/core';
import { PostgresStore, PgVector } from '@mastra/pg';
import { networkRoute } from '@mastra/ai-sdk';
import { openai } from '@ai-sdk/openai';
import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

"use strict";
const storage$1 = new PostgresStore({
  connectionString: process.env.DATABASE_URL
});
const vectorStore = new PgVector({
  connectionString: process.env.DATABASE_URL
});
const formulationAgentMemory = new Memory({
  storage: storage$1,
  vector: vectorStore,
  embedder: "openai/text-embedding-3-small",
  options: {
    lastMessages: 20,
    workingMemory: {
      enabled: true,
      scope: "thread"
    },
    semanticRecall: {
      topK: 5,
      messageRange: 2,
      scope: "thread"
    }
  }
});

"use strict";
const formulationAgentDescription = `This is the main formulation agent that coordinates product costing and ingredient analysis.
It routes requests to appropriate sub-agents and workflows based on the task.
Use this agent for:
- Complete product costing calculations
- Ingredient matching and validation
- Manufacturing cost estimation
- Blender selection and batch planning`;
const formulationAgentInstructions = `You are the main formulation coordinator agent for pharmaceutical and nutraceutical product development.

Your network includes:
1. **Ingredient Matching Agent**: For matching, validating, and suggesting raw material ingredients
2. **Product Costing Workflow**: For complete product costing including:
   - Product analysis (density, mass, volume calculations)
   - Raw material cost calculations
   - Blender selection
   - Manufacturing operations (weigh-up, mixing, coating/encapsulation)

When a user asks about:
- Ingredient specifications, alternatives, or validation \u2192 Route to ingredientMatchingAgent
- Product costing, manufacturing costs, or batch planning \u2192 Route to productCostingWorkflow
- Complete formulation analysis \u2192 Coordinate between both

Always provide comprehensive responses with detailed breakdowns.
When using the product costing workflow, ensure all required inputs are provided:
- raw_materials: Array of materials with id, material_name, cost_per_kg, density_g_per_ml, mass_per_unit_in_mg
- form: "tablet" or "capsule"
- units_per_finished_good: Number of units per container
- finished_good_quantity: Total containers to produce

Explain results clearly and highlight key cost drivers and optimization opportunities.`;

"use strict";
const ingredientMatchingAgent = new Agent({
  name: "ingredient-matching-agent",
  description: `This agent matches and validates raw material ingredients for formulations.
    It analyzes ingredient specifications, densities, costs, and compatibility.
    Use this agent when you need to:
    - Match ingredients to formulation requirements
    - Validate ingredient specifications (density, cost per kg)
    - Suggest alternative ingredients based on requirements
    - Check ingredient compatibility for tablet or capsule formulations`,
  instructions: `You are an expert ingredient matching specialist for pharmaceutical and nutraceutical formulations.

Your responsibilities:
1. Analyze ingredient requirements and match them to available raw materials
2. Validate ingredient specifications including density (g/mL), cost per kg, and mass per unit
3. Suggest ingredient alternatives when requested
4. Ensure ingredient compatibility for the specified form (tablet or capsule)
5. Calculate ingredient overage percentages based on material properties

When matching ingredients:
- Consider density ranges typical for the material type
- Validate cost per kg is within market ranges
- Ensure mass per unit is appropriate for the dosage form
- Flag any potential compatibility issues

Always provide detailed reasoning for your ingredient recommendations.`,
  model: openai("gpt-4o-mini")
});

"use strict";

"use strict";
const workflow_input = z.object({
  raw_materials: z.array(
    z.object({
      id: z.string().optional().describe("Unique identifier for the raw material"),
      material_name: z.string().describe("Name of the raw material/ingredient"),
      cost_per_kg: z.number().describe("Cost per kilogram of the material in dollars"),
      density_g_per_ml: z.number().describe("Density of the material in grams per milliliter"),
      mass_per_unit_in_mg: z.number().describe("Mass of this material per single unit (tablet/capsule) in milligrams"),
      ingredient_overage_percent: z.number().optional().default(0).describe("Additional percentage to account for ingredient-level waste/loss")
    })
  ).describe("List of raw materials with their costs, densities and quantities"),
  form: z.enum(["tablet", "capsule"]).describe("Product form - tablet or capsule"),
  units_per_finished_good: z.number().describe("Number of units per finished good (e.g., 100 tablets per bottle)"),
  finished_good_quantity: z.number().describe("Total number of finished goods to produce (e.g., 1000 bottles)"),
  freight_percent_on_raw_materials: z.number().optional().default(4).describe("Freight cost as percentage of raw material cost"),
  yield_loss_percent_on_raw_materials: z.number().optional().default(8).describe("Yield loss percentage for blend inefficiency"),
  product_overage_percent: z.number().optional().default(0).describe("Product-level overage percentage")
});
const product_analysis_output = z.object({
  per_unit: z.object({
    density_g_per_ml: z.number().describe("Weighted average density per single unit in g/mL"),
    mass_in_g: z.number().describe("Total mass of a single unit in grams"),
    volume_in_ml: z.number().describe("Total volume of a single unit in milliliters")
  }).describe("Physical properties per single unit (tablet/capsule)"),
  per_finished_good: z.object({
    density_g_per_ml: z.number().describe("Weighted average density per finished good in g/mL"),
    mass_in_g: z.number().describe("Total mass per finished good in grams"),
    volume_in_ml: z.number().describe("Total volume per finished good in milliliters")
  }).describe("Physical properties per finished good (e.g., per bottle)"),
  per_product: z.object({
    density_g_per_ml: z.number().describe("Weighted average density for entire product batch in g/mL"),
    mass_in_kg: z.number().describe("Total mass for entire product batch in kilograms"),
    volume_in_ml: z.number().describe("Total volume for entire product batch in milliliters")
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
      volume_per_product_ml: z.number().describe("Total volume of this material for entire batch in milliliters")
    })
  ).describe("Detailed breakdown of mass and volume per material")
});
const cost_analysis_output = z.object({
  ingredient_cost_breakdown: z.array(
    z.object({
      id: z.string().optional().describe("Unique identifier for the raw material"),
      material_name: z.string().describe("Name of the raw material"),
      required_mass_kg: z.number().describe("Total required mass including overage in kilograms"),
      total_cost_for_material: z.number().describe("Total cost for this material in dollars"),
      cost_per_unit: z.number().describe("Cost contribution per single unit in dollars"),
      cost_per_finished_good: z.number().describe("Cost contribution per finished good in dollars")
    })
  ).describe("Cost breakdown per ingredient"),
  base_material_cost: z.number().describe("Sum of all ingredient costs before adjustments in dollars"),
  yield_loss_cost: z.number().describe("Cost added for yield/blend loss in dollars"),
  freight_cost: z.number().describe("Inbound freight cost in dollars"),
  product_overage_cost: z.number().describe("Product overage cost in dollars"),
  total_raw_material_cost: z.number().describe("Total raw material cost including all adjustments in dollars"),
  cost_per_unit: z.number().describe("Raw material cost per single unit in dollars"),
  cost_per_finished_good: z.number().describe("Raw material cost per finished good in dollars")
});
const blender_option_schema = z.object({
  blender_size_cu_ft: z.number().describe("Blender total capacity in cubic feet"),
  working_capacity_cu_ft: z.number().describe("Blender working capacity (accounting for fill fraction) in cubic feet"),
  batches: z.number().describe("Number of batches required with this blender"),
  fill_fraction: z.number().describe("Actual fill fraction (0-1) when using this blender")
});
const operation_breakdown_schema = z.object({
  operation: z.string().describe("Name of the manufacturing operation"),
  headcount: z.number().describe("Number of workers required for this operation"),
  setup_hours: z.number().describe("Setup time in hours"),
  run_hours: z.number().describe("Run time in hours"),
  machine_hours: z.number().describe("Total machine hours (setup + run)"),
  labor_hours: z.number().describe("Total labor hours (machine hours \xD7 headcount)"),
  overhead_cost: z.number().describe("Overhead cost in dollars (machine hours \xD7 overhead rate)"),
  labor_cost: z.number().describe("Labor cost in dollars (labor hours \xD7 labor rate)"),
  total_cost: z.number().describe("Total operation cost in dollars (overhead + labor)")
});
const manufacturing_cost_output = z.object({
  blender: z.object({
    blender_size_cu_ft: z.number().describe("Selected blender size in cubic feet"),
    batches: z.number().describe("Number of batches required"),
    required_volume_cu_ft: z.number().describe("Required product volume in cubic feet"),
    working_capacity_cu_ft: z.number().describe("Blender working capacity in cubic feet"),
    working_fill_fraction: z.number().describe("Working fill fraction (typically 0.8 or 1.0 for 300 cu ft)")
  }).describe("Selected blender details"),
  blender_options: z.array(blender_option_schema).describe("All available blender options with their batch calculations"),
  operations: z.array(operation_breakdown_schema).describe("Breakdown of each manufacturing operation"),
  totals: z.object({
    machine_hours: z.number().describe("Total machine hours across all operations"),
    labor_hours: z.number().describe("Total labor hours across all operations"),
    overhead_cost: z.number().describe("Total overhead cost in dollars"),
    labor_cost: z.number().describe("Total labor cost in dollars"),
    grand_total: z.number().describe("Grand total manufacturing cost in dollars")
  }).describe("Aggregated totals across all manufacturing operations")
});
const blender_output = z.object({
  blender_size_cu_ft: z.number().describe("Selected blender size in cubic feet"),
  batches: z.number().describe("Number of batches required"),
  required_volume_cu_ft: z.number().describe("Required product volume in cubic feet"),
  working_capacity_cu_ft: z.number().describe("Blender working capacity in cubic feet"),
  working_fill_fraction: z.number().describe("Working fill fraction (typically 0.8 or 1.0 for 300 cu ft)")
});
const shared_state_schema = z.object({
  workflow_input: workflow_input.optional().describe("Original workflow input data"),
  product_analysis: product_analysis_output.optional().describe("Product analysis results from analyze_product step"),
  cost_analysis: cost_analysis_output.optional().describe("Cost analysis results from calculate_material_cost step"),
  blender: blender_output.optional().describe("Selected blender from select_blender step"),
  blender_options: z.array(blender_option_schema).optional().describe("All blender options from select_blender step"),
  operations: z.array(operation_breakdown_schema).optional().describe("Manufacturing operations accumulated across steps")
});

"use strict";
const analyze_product = createStep({
  id: "analyze_product",
  inputSchema: workflow_input,
  outputSchema: product_analysis_output,
  stateSchema: shared_state_schema,
  execute: async ({ inputData, state, setState }) => {
    const { raw_materials, units_per_finished_good, finished_good_quantity } = inputData;
    let total_mass_per_unit_g = 0;
    let total_volume_per_unit_ml = 0;
    const material_breakdown = raw_materials.map((material) => {
      const mass_per_unit_g = material.mass_per_unit_in_mg / 1e3;
      const volume_per_unit_ml = mass_per_unit_g / material.density_g_per_ml;
      const mass_per_finished_good_g2 = mass_per_unit_g * units_per_finished_good;
      const volume_per_finished_good_ml2 = volume_per_unit_ml * units_per_finished_good;
      const mass_per_product_kg2 = mass_per_finished_good_g2 * finished_good_quantity / 1e3;
      const volume_per_product_ml2 = volume_per_finished_good_ml2 * finished_good_quantity;
      total_mass_per_unit_g += mass_per_unit_g;
      total_volume_per_unit_ml += volume_per_unit_ml;
      return {
        ...material.id && { id: material.id },
        material_name: material.material_name,
        mass_per_unit_g,
        volume_per_unit_ml,
        mass_per_finished_good_g: mass_per_finished_good_g2,
        volume_per_finished_good_ml: volume_per_finished_good_ml2,
        mass_per_product_kg: mass_per_product_kg2,
        volume_per_product_ml: volume_per_product_ml2
      };
    });
    const density_g_per_ml = total_volume_per_unit_ml > 0 ? total_mass_per_unit_g / total_volume_per_unit_ml : 0;
    const mass_per_finished_good_g = total_mass_per_unit_g * units_per_finished_good;
    const volume_per_finished_good_ml = total_volume_per_unit_ml * units_per_finished_good;
    const mass_per_product_kg = mass_per_finished_good_g * finished_good_quantity / 1e3;
    const volume_per_product_ml = volume_per_finished_good_ml * finished_good_quantity;
    const result = {
      per_unit: { density_g_per_ml, mass_in_g: total_mass_per_unit_g, volume_in_ml: total_volume_per_unit_ml },
      per_finished_good: { density_g_per_ml, mass_in_g: mass_per_finished_good_g, volume_in_ml: volume_per_finished_good_ml },
      per_product: { density_g_per_ml, mass_in_kg: mass_per_product_kg, volume_in_ml: volume_per_product_ml },
      material_breakdown
    };
    setState({ ...state, workflow_input: inputData, product_analysis: result });
    return result;
  }
});

"use strict";
const calculate_material_cost = createStep({
  id: "calculate_material_cost",
  inputSchema: product_analysis_output,
  outputSchema: cost_analysis_output,
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const workflow_data = state.workflow_input;
    const {
      raw_materials,
      units_per_finished_good,
      finished_good_quantity,
      freight_percent_on_raw_materials,
      yield_loss_percent_on_raw_materials,
      product_overage_percent
    } = workflow_data;
    const total_units = units_per_finished_good * finished_good_quantity;
    const ingredient_cost_breakdown = raw_materials.map((material) => {
      const { id, material_name, cost_per_kg, mass_per_unit_in_mg, ingredient_overage_percent } = material;
      const required_mass_mg = mass_per_unit_in_mg * total_units * (1 + ingredient_overage_percent / 100);
      const required_mass_kg = required_mass_mg / 1e6;
      const total_cost_for_material = required_mass_kg * cost_per_kg;
      const cost_per_unit2 = total_cost_for_material / total_units;
      const cost_per_finished_good2 = total_cost_for_material / finished_good_quantity;
      return {
        ...id && { id },
        material_name,
        required_mass_kg,
        total_cost_for_material,
        cost_per_unit: cost_per_unit2,
        cost_per_finished_good: cost_per_finished_good2
      };
    });
    const base_material_cost = ingredient_cost_breakdown.reduce((sum, m) => sum + m.total_cost_for_material, 0);
    const yield_loss_cost = yield_loss_percent_on_raw_materials / 100 * base_material_cost;
    const freight_cost = freight_percent_on_raw_materials / 100 * base_material_cost;
    const product_overage_cost = product_overage_percent / 100 * base_material_cost;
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
      cost_per_finished_good
    };
    setState({ ...state, cost_analysis: result });
    return result;
  }
});

"use strict";
const LITERS_PER_CUBIC_FOOT = 28.316846592;
const FIXED_BLENDER_SIZES_CUFT = [5, 12.5, 60, 150, 300];
const WORKING_FILL_FRACTION = 0.8;
const OVERHEAD_RATE_PER_MACHINE_HOUR = 205;
const LABOR_RATE_PER_PERSON_HOUR = 40;
const WEIGH_UP_CONFIG = {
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
    { low: 66, high: Infinity, rate: 7.5 }
  ]
};
const MIXING_CONFIG = {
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
    { low: 66, high: Infinity, rate: 5.25 }
  ]
};
const FORM_PROCESS_CONFIG = {
  coating: { setup_hours: 0.75, headcount: 1 },
  encapsulation: { setup_hours: 0.75, headcount: 1 }
};
const get_run_rate = (config, rm_lines) => {
  const match = config.run_rates.find((r) => rm_lines >= r.low && rm_lines <= r.high);
  return match ? match.rate : config.run_rates[config.run_rates.length - 1].rate;
};

"use strict";
const select_blender = createStep({
  id: "select_blender",
  inputSchema: cost_analysis_output,
  outputSchema: z.object({ blender: blender_output, blender_options: z.array(blender_option_schema) }),
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const product_analysis_data = state.product_analysis;
    const total_mass_kg = product_analysis_data.per_product.mass_in_kg;
    const bulk_density_kg_per_l = product_analysis_data.per_unit.density_g_per_ml;
    const required_volume_liters = total_mass_kg / bulk_density_kg_per_l;
    const required_volume_cu_ft = required_volume_liters / LITERS_PER_CUBIC_FOOT;
    const blender_options = FIXED_BLENDER_SIZES_CUFT.map((size) => {
      const working_fill = size === 300 ? 1 : WORKING_FILL_FRACTION;
      const working_capacity = size * working_fill;
      const batches = Math.max(1, Math.ceil(required_volume_cu_ft / working_capacity));
      const fill_fraction = Math.min(1, required_volume_cu_ft / (batches * working_capacity));
      return {
        blender_size_cu_ft: size,
        working_capacity_cu_ft: working_capacity,
        batches,
        fill_fraction
      };
    });
    const sorted = blender_options.slice().sort((a, b) => {
      if (a.batches !== b.batches) return a.batches - b.batches;
      const a_delta = Math.abs(1 - a.fill_fraction);
      const b_delta = Math.abs(1 - b.fill_fraction);
      if (a_delta !== b_delta) return a_delta - b_delta;
      return a.blender_size_cu_ft - b.blender_size_cu_ft;
    });
    const selected = sorted[0];
    const blender = {
      blender_size_cu_ft: selected.blender_size_cu_ft,
      batches: selected.batches,
      required_volume_cu_ft,
      working_capacity_cu_ft: selected.working_capacity_cu_ft,
      working_fill_fraction: selected.working_capacity_cu_ft / selected.blender_size_cu_ft
    };
    setState({ ...state, blender, blender_options, operations: [] });
    return { blender, blender_options };
  }
});

"use strict";
const calculate_weigh_up = createStep({
  id: "calculate_weigh_up",
  inputSchema: z.object({ blender: blender_output, blender_options: z.array(blender_option_schema) }),
  outputSchema: operation_breakdown_schema,
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const workflow_data = state.workflow_input;
    const blender = state.blender;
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
      total_cost
    };
    setState({ ...state, operations: [...state.operations || [], result] });
    return result;
  }
});

"use strict";
const calculate_mixing = createStep({
  id: "calculate_mixing",
  inputSchema: operation_breakdown_schema,
  outputSchema: operation_breakdown_schema,
  stateSchema: shared_state_schema,
  execute: async ({ state, setState }) => {
    const workflow_data = state.workflow_input;
    const blender = state.blender;
    const rm_lines = workflow_data.raw_materials.length;
    const batches = blender.batches;
    const { setup_hours: setup_base, headcount } = MIXING_CONFIG;
    const run_rate = get_run_rate(MIXING_CONFIG, rm_lines);
    const setup_hours = setup_base + (batches - 1) * (setup_base / 2);
    const run_hours = run_rate * batches;
    const machine_hours = setup_hours + run_hours;
    const labor_hours = headcount * machine_hours;
    const overhead_cost = machine_hours * OVERHEAD_RATE_PER_MACHINE_HOUR;
    const labor_cost = labor_hours * LABOR_RATE_PER_PERSON_HOUR;
    const total_cost = overhead_cost + labor_cost;
    const result = {
      operation: "Mixing",
      headcount,
      setup_hours,
      run_hours,
      machine_hours,
      labor_hours,
      overhead_cost,
      labor_cost,
      total_cost
    };
    setState({ ...state, operations: [...state.operations || [], result] });
    return result;
  }
});

"use strict";
const calculate_form_process = createStep({
  id: "calculate_form_process",
  inputSchema: operation_breakdown_schema,
  outputSchema: manufacturing_cost_output,
  stateSchema: shared_state_schema,
  execute: async ({ state }) => {
    const workflow_data = state.workflow_input;
    const blender = state.blender;
    const blender_options = state.blender_options;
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
      total_cost
    };
    const operations = [...state.operations || [], form_result];
    const totals = operations.reduce(
      (acc, op) => ({
        machine_hours: acc.machine_hours + op.machine_hours,
        labor_hours: acc.labor_hours + op.labor_hours,
        overhead_cost: acc.overhead_cost + op.overhead_cost,
        labor_cost: acc.labor_cost + op.labor_cost,
        grand_total: acc.grand_total + op.total_cost
      }),
      { machine_hours: 0, labor_hours: 0, overhead_cost: 0, labor_cost: 0, grand_total: 0 }
    );
    return {
      blender,
      blender_options,
      operations,
      totals
    };
  }
});

"use strict";
const product_costing_workflow = createWorkflow({
  id: "product_costing_workflow",
  inputSchema: workflow_input,
  outputSchema: z.object({
    product_analysis: product_analysis_output,
    cost_analysis: cost_analysis_output,
    manufacturing_cost: manufacturing_cost_output
  }),
  stateSchema: shared_state_schema
}).then(analyze_product).then(calculate_material_cost).then(select_blender).then(calculate_weigh_up).then(calculate_mixing).then(calculate_form_process).commit();

"use strict";
const formulationAgent = new Agent({
  name: "formulation-agent",
  description: formulationAgentDescription,
  instructions: formulationAgentInstructions,
  model: openai("gpt-4o-mini"),
  agents: {
    ingredientMatchingAgent
  },
  workflows: {
    productCostingWorkflow: product_costing_workflow
  },
  memory: formulationAgentMemory
});

"use strict";

"use strict";
const storage = new PostgresStore({
  connectionString: process.env.DATABASE_URL
});
const mastra = new Mastra({
  storage,
  agents: {
    formulationAgent,
    ingredientMatchingAgent
  },
  server: {
    apiRoutes: [networkRoute({
      path: "/formulation/network",
      agent: "formulationAgent"
    })]
  }
});

export { mastra };
