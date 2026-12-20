const STATUS_LABELS: Record<string, string> = {
  ready_to_apply: "Ready to Apply",
  full_time: "Full-time",
  part_time: "Part-time",
  career_page: "Career page",
  public_api: "Public API",
};

export function labelize(value: string): string {
  return (
    STATUS_LABELS[value] ??
    value
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}
