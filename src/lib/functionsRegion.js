/**
 * The region every Edge Function call names. EU data rule: Supabase runs a
 * function in the region nearest the caller unless the call says otherwise,
 * so someone outside Europe would have their request handled outside the EU.
 * Must match the Supabase project's region (Dublin, eu-west-1).
 */
export const FUNCTIONS_REGION = 'eu-west-1';
