import { Card, CardContent } from "@/components/ui/card";

export default function SummaryCard({
  title,
  value,
  unit,
  description,
  icon: Icon,
  iconColor = "text-green-700",
  iconBackground = "bg-green-100",
}) {
  return (
    <Card className="rounded-2xl border-slate-200 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {title}
            </p>

            <div className="mt-3 flex items-baseline gap-2">
              <h3 className="text-2xl font-bold tracking-tight text-slate-800">
                {value}
              </h3>

              {unit && (
                <span className="text-xs text-muted-foreground">{unit}</span>
              )}
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              {description}
            </p>
          </div>

          <div className={`rounded-xl p-3 ${iconBackground}`}>
            <Icon size={22} className={iconColor} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}