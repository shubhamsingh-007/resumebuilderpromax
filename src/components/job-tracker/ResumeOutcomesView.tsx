import { FileText, Filter } from "lucide-react";

import { Button } from "@/components/ui/button";
import { computeResumeVersionOutcomes } from "@/lib/job-tracker/domain";
import type { JobCard, JobStage } from "@/lib/job-tracker/types";

export function ResumeOutcomesView({
  jobs,
  stages,
  onFilterByResume,
}: {
  jobs: JobCard[];
  stages: JobStage[];
  onFilterByResume: (resumeId: string) => void;
}) {
  const outcomes = computeResumeVersionOutcomes(jobs, stages);

  if (outcomes.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#ECE7E4] p-10 text-center space-y-2">
        <FileText className="w-8 h-8 text-slate-300 mx-auto" />
        <h3 className="text-base font-bold text-[#18152B]">No resume snapshots attached yet</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          When you move a job to Applied (or attach a resume inside a job card), a frozen snapshot
          is saved and its stage outcomes will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#ECE7E4] shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-[#ECE7E4]">
        <h2 className="text-base font-extrabold text-[#18152B]">Outcomes by Resume Version</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Track how many applications each resume version has and where they stand across stages.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#ECE7E4] bg-[#FBF8F6] text-left text-xs font-bold text-slate-600">
              <th className="py-3 px-4">Resume Version</th>
              <th className="py-3 px-4 text-right">Applications</th>
              {outcomes[0]?.byStage.map((st) => (
                <th key={st.stageId} className="py-3 px-3 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: st.stageColor }}
                    />
                    {st.stageName}
                  </span>
                </th>
              ))}
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECE7E4]">
            {outcomes.map((row) => (
              <tr key={row.resumeId} className="hover:bg-[#FBF8F6]/60">
                <td className="py-3 px-4 font-semibold text-[#18152B]">{row.resumeName}</td>
                <td className="py-3 px-4 text-right font-bold tabular-nums">
                  {row.totalApplications}
                </td>
                {row.byStage.map((st) => (
                  <td key={st.stageId} className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {st.count > 0 ? (
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-[#18152B]">
                        {st.count}
                      </span>
                    ) : (
                      <span className="text-slate-300">0</span>
                    )}
                  </td>
                ))}
                <td className="py-3 px-4 text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => onFilterByResume(row.resumeId)}
                  >
                    <Filter className="w-3 h-3" /> Filter board
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
