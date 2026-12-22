import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: String,
  value: { type: Number, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);

/** Atomically returns the next number in a named sequence. */
export async function nextSequence(name) {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { value: 1 } },
    { returnDocument: 'after', upsert: true },
  );
  return counter.value;
}
