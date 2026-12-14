/** JSON value stored in a jsonb column. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
