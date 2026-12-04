import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AuditModule } from "../audit/audit.module";
import { FilesModule } from "../files/files.module";
import { ReportsController } from "./reports.controller";
import { SemesterDataController } from "./semester-data.controller";
import { ReportAccessController } from "./report-access.controller";
import { ReportCompletenessController } from "./report-completeness.controller";
import { ReportExtracurricularController } from "./report-extracurricular.controller";
import { ReportPortfolioController } from "./report-portfolio.controller";
import { ReportWorkflowController } from "./report-workflow.controller";
import { ReportWorkspaceController } from "./report-workspace.controller";
import { ReportResponsesController } from "./report-responses.controller";
import { ParentController } from "../parent/parent.controller";
import { ReportPublicationJobsService } from "./report-publication-jobs.service";
import { InternalMaintenanceController } from "../common/internal-maintenance.controller";
@Module({
  imports: [AuthModule, AuditModule, FilesModule],
  providers: [ReportPublicationJobsService],
  controllers: [
    ReportsController,
    SemesterDataController,
    ReportAccessController,
    ReportCompletenessController,
    ReportExtracurricularController,
    ReportPortfolioController,
    ReportWorkflowController,
    ReportWorkspaceController,
    ReportResponsesController,
    ParentController,
    InternalMaintenanceController,
  ],
})
export class ReportsModule {}
