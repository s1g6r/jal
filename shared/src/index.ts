/**
 * @jalrakshak/shared — single source of truth for cross-app TypeScript types.
 * Consumed by mobile, dashboard, and backend so all three agree on the shape
 * of a Case, WaterReport, DistrictRisk, and Alert.
 */

export * from './case';
export * from './water';
export * from './risk';
export * from './alert';
export * from './sync';
export * from './predict';
