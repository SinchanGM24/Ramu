import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { AuthModule } from "../auth/auth.module";
import { StudentsController } from "./students.controller";
import { StudentPhotoController } from "./student-photo.controller";
import { FilesModule } from "../files/files.module";
@Module({
  imports: [AuthModule, AuditModule, FilesModule],
  controllers: [StudentsController, StudentPhotoController],
})
export class StudentsModule {}
