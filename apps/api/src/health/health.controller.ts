import { Controller, Get } from "@nestjs/common";

@Controller()
export class HealthController {
  @Get("health")
  health() {
    return { status: "ok", service: "api" };
  }

  @Get("ready")
  ready() {
    return { status: "ready" };
  }

  @Get("metrics")
  metrics() {
    return "# TrackWatch metrics placeholder\ntrackwatch_api_up 1\n";
  }
}
