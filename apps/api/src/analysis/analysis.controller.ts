import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { analyzePageSchema } from "@trackwatch/shared";
import { AuthGuard } from "../auth/auth.guard.js";
import { ZodPipe } from "../common/zod.pipe.js";
import { AnalysisService } from "./analysis.service.js";

@Controller("analysis")
@UseGuards(AuthGuard)
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  @Post("page")
  analyze(@Body(new ZodPipe(analyzePageSchema)) body: { url: string }) {
    return this.analysis.analyze(body.url);
  }
}
