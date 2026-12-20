import User from "../model/user.model.js";

const normalize = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

// Repeatable startup migration: lowercase and trim every stored email.
// If the normalized email already belongs to another account we skip the
// record and log it instead of crashing on the unique index.
export const normalizeEmails = async () => {
  const users = User.find({}, { email: 1 }).lean().cursor();
  let updated = 0;
  let skipped = 0;

  for await (const user of users) {
    const normalized = normalize(user.email);

    if (!normalized || normalized === user.email) continue;

    const conflict = await User.exists({
      email: normalized,
      _id: { $ne: user._id },
    });

    if (conflict) {
      skipped += 1;
      continue;
    }

    try {
      const result = await User.updateOne(
        { _id: user._id, email: user.email },
        { $set: { email: normalized } },
      );
      updated += result.modifiedCount;
    } catch (err) {
      if (err.code !== 11000) throw err;
      skipped += 1;
    }
  }

  console.log(
    `[migration] Email normalization complete: ${updated} updated, ${skipped} skipped`,
  );
};
