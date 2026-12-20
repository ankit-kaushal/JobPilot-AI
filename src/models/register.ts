import { type Model, model, models, type Schema } from "mongoose";

export function registerModel<T>(name: string, schema: Schema<T>): Model<T> {
  const existing = models[name];
  if (existing) return existing as Model<T>;
  return model<T>(name, schema);
}
