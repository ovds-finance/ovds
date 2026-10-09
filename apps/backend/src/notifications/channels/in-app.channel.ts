/**
 * In-app channel: persists a Notification row and broadcasts it over
 * the WebSocket gateway so the React client receives it in real time.
 */
import { Injectable, Logger } from '@nestjs/common';
import { WS_EVENTS } from '@ovds/shared';

import { PrismaService } from '../../common/prisma.service';
import { NotificationGateway } from '../notification.gateway';
import type { InAppJobData } from '../notification.jobs';

import type { INotificationChannel } from './notification-channel.interface';

@Injectable()
export class InAppChannel implements INotificationChannel<InAppJobData> {
  readonly channelName = 'in_app';
  private readonly logger = new Logger(InAppChannel.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationGateway,
  ) {}

  async send(payload: InAppJobData): Promise<void> {
    // Persist to DB
    const notification = await this.prisma.notification.create({
      data: {
        userId:    payload.userId,
        companyId: payload.companyId,
        title:     payload.title,
        message:   payload.message,
        link:      payload.link,
        type:      'INFO',
      },
    });

    // Push to connected WebSocket clients.
    //
    // The event name is the shared WS_EVENTS.NOTIFICATION_NEW contract. It was
    // previously emitted as a bare `notification`, which no client listens for —
    // both the Portal and MoR realtime hooks subscribe to `notification:new`, so
    // every push was silently dropped and the realtime layer had no effect.
    this.gateway.sendToUser(payload.userId, WS_EVENTS.NOTIFICATION_NEW, {
      id:        notification.id,
      title:     notification.title,
      message:   notification.message,
      link:      notification.link,
      isRead:    notification.isRead,
      createdAt: notification.createdAt,
    });

    this.logger.debug(`In-app notification ${notification.id} sent to user ${payload.userId}`);
  }
}
