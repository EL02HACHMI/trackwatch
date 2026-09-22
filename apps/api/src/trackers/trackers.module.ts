import { Module } from "@nestjs/common";
import { TrackersController } from "./trackers.controller.js";
import { TrackersService } from "./trackers.service.js";

@Module({
  controllers: [TrackersController],
  providers: [TrackersService]
})
export class TrackersModule {}
