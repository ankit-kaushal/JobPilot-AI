import { Schema, Types } from "mongoose";
import { FOLLOW_UP_STATUSES } from "@/config/domain";
import { registerModel } from "@/models/register";

export interface IFollowUp {
  user: Types.ObjectId;
  application: Types.ObjectId;
  dueAt: Date;
  completedAt?: Date;
  note?: string;
  status: (typeof FOLLOW_UP_STATUSES)[number];
  createdAt: Date;
  updatedAt: Date;
}

const followUpSchema = new Schema<IFollowUp>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    application: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    dueAt: { type: Date, required: true },
    completedAt: { type: Date },
    note: { type: String, maxlength: 1_000 },
    status: {
      type: String,
      enum: FOLLOW_UP_STATUSES,
      default: "pending",
      required: true,
    },
  },
  { timestamps: true, collection: "follow_ups" },
);

followUpSchema.index({ user: 1, status: 1, dueAt: 1 });
followUpSchema.index({ application: 1, dueAt: 1 });

export const FollowUp = registerModel<IFollowUp>("FollowUp", followUpSchema);
