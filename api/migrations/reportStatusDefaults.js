import Report from "../model/report.model.js";

const STATUS_MAP = {
  open: "new",
  new: "new",
  reviewing: "reviewing",
  resolved: "resolved",
};

/**
 * Reports used to only have open/resolved. Map them onto the moderation
 * workflow statuses so admin queues keep working after the upgrade.
 */
export const applyReportStatusDefaults = async () => {
  const reports = await Report.find({
    status: { $nin: ["new", "reviewing", "resolved"] },
  }).select("status");

  for (const report of reports) {
    report.status = STATUS_MAP[report.status] || "new";
    await report.save();
  }

  if (reports.length) {
    console.log(`Report status defaults complete: ${reports.length} updated`);
  }
};
