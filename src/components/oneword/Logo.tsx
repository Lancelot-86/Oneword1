export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <div className={`inline-flex items-center gap-1 font-bold ${big ? "text-5xl" : "text-2xl"}`} aria-label="OneWord">
      <span className="chunky -rotate-6 rounded-2xl bg-primary px-3 py-0.5">One</span>
      <span className="chunky rotate-3 rounded-2xl bg-secondary px-3 py-0.5">Word</span>
    </div>
  );
}
